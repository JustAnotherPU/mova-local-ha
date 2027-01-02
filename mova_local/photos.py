"""Obstacle photos for getDeiviceFile (HA-INTEGRATION §7): cache, one 4/6 per path ever, late arrivals.

The 4/6 goes through robot.call, so the guard checks it and writes the ledger line before the publish
(RULES R2, R3). This module never touches the ledger itself and never retries.

The pwd canary (RULES R22), one photo, once per firmware: while album export is on with an album_iv, /data/pwd_proven
does not hold the robot's current firmware, no canary failed or halted the album, and no other canary request is in
flight, a Photos made with pwd=True (the gallery's, shared with photo_export) sends a random pwd, recorded in /data
first (store.upload_pwd_set, never replaced). The robot should then upload an AES-128-ECB copy (key MD5(pwd)) and keep
its file. An arrival that decrypts to a JPEG proves it (/data/pwd_proven; album.py waits for that). One that comes
back plain halts the album export (/data/album_halted) and is still served. One that is neither is kept in
/data/album_quarantine/ and ends the canary (/data/pwd_canary_failed; that one photo is lost: R3 never asks twice).
Every other request is sent with an empty pwd, as before. Late arrivals get the same handling.

Some robots also upload each photo by themselves, without a 4/6: sent() finds such an upload
and open_sent() decrypts it. It stays on disk as it came, and nothing is asked of the robot.
"""
import asyncio
import json
import logging
import os
import re
import secrets
import tempfile
import threading
import time

from . import cipher
from .broker import RobotOffline
from .guard import INTERNAL, Denied
from .robot import RobotError

log = logging.getLogger(__name__)

# HA-INTEGRATION §7 pattern; the id is capped so the object name aiimg_<id>.jpg fits the guard's 128 characters.
FILENAME = re.compile(r"data/record/ai_image/((?!\.)[A-Za-z0-9_.-]{1,118})\.jpg")
UPLOAD_TIMEOUT = 10.0  # §7: action timeout 10 s
ANSWER_WITHIN = 12.0  # §7: the integration's call times out after 15 s
POLL = 0.25  # inferred: seconds between checks for the uploaded file
JPEG = b"\xff\xd8\xff"
SENT = re.compile(r"(?!\.)[A-Za-z0-9_.-]{1,118}\.jpg-[A-Za-z0-9_.-]{1,64}")  # <file name>-<object id>
_TAKE = threading.Lock()  # every Photos of the process (gallery's and photo_export's) takes arrivals one at a time


def sent(store, file, object_id, key):
    """The upload of a photo the robot sent by itself, as a path, or None. file, object_id and key: the obstacle's own, from
    the map. The name is camera/<file name>-<object id>, the content AES-128-ECB with key MD5(key) [T map.py
    get_obstacle_image; observed, r2338a fw 4.3.9_1574]."""
    if not all(isinstance(v, str) for v in (file, object_id, key)) or len(key) < 2 or cipher.openssl_path() is None:
        return None
    name = f"{file.rsplit('/', 1)[-1]}-{object_id}"
    if not SENT.fullmatch(name):
        return None
    try:
        path = store.resolve_upload(f"camera/{name}")
        size = path.stat().st_size if path.is_file() else 0  # the upload server renames .part only when complete
    except (OSError, ValueError):
        return None
    return path if size and size % 16 == 0 else None  # whole AES blocks


def open_sent(path, key):
    """The JPEG in an upload found by sent(), or None when the key does not open it. Raises cipher.OpensslUnavailable."""
    try:
        data = cipher.ecb_decrypt(path.read_bytes(), key)
    except cipher.OpensslUnavailable:
        raise
    except (OSError, cipher.CipherError):
        return None
    return data if data.startswith(JPEG) else None


class Photos:
    def __init__(self, robot, store, request=True, monotonic=time.monotonic, pwd=False):
        self.robot, self.store, self.request, self._mono = robot, store, request, monotonic
        self.pwd = pwd  # send a random pwd (the R22 canary) when openssl is there
        self._lock = asyncio.Lock()  # inferred: one photo request at a time is enough

    def _take(self, cache, arrival):
        """Move a finished upload into the cache (late arrivals included), then return the cached bytes or None.
        An upload sent with a pwd is decrypted first (see the module docstring)."""
        with _TAKE:
            if arrival.is_file():  # the upload server renames .part only when complete
                self._open(cache, arrival)
            return cache.read_bytes() if cache.is_file() else None

    def _open(self, cache, arrival):
        cache.parent.mkdir(parents=True, exist_ok=True)
        pwd = self.store.upload_pwd(arrival.name)
        if pwd is None:  # sent with an empty pwd: arrives plain
            os.replace(arrival, cache)
            return
        raw = arrival.read_bytes()
        if raw.startswith(JPEG):
            self.store.halt_album(f"photo {arrival.name} was fetched with a pwd but arrived without the pwd "
                                  "encryption")  # first, before anything else
            os.replace(arrival, cache)
        else:
            try:
                plain = cipher.ecb_decrypt(raw, pwd)
            except cipher.OpensslUnavailable:
                log.warning("photo %s: openssl did not run; tried again on the next call", arrival.name)
                return
            except cipher.CipherError:
                plain = b""
            if not plain.startswith(JPEG):
                self.store.fail_canary(f"photo {arrival.name} fetched with a pwd is neither plain nor decryptable")
                self.store.quarantine(arrival)
                return
            self.store.prove_pwd()
            fd, tmp = tempfile.mkstemp(dir=cache.parent, prefix=f".{cache.name}.")
            try:
                with os.fdopen(fd, "wb") as f:
                    f.write(plain)
                os.replace(tmp, cache)
            except BaseException:
                os.unlink(tmp)
                raise
            arrival.unlink(missing_ok=True)
        self.store.upload_pwd_drop(arrival.name)

    def _canary(self):
        """True when this request should carry the canary pwd (module docstring)."""
        st = self.store
        fw = st.firmware()  # unknown firmware: no proof can be recorded, so no canary either
        return (self.pwd and st.album_enabled and isinstance(fw, str) and bool(fw) and "\n" not in fw
                and cipher.openssl_path() is not None and not st.pwd_proven()
                and not st.canary_failed() and not st.album_halted() and not st.canary_pending())

    def _forget(self, obj, pwd):
        """The request never left (guard denial) or the robot refused it: drop its pwd. Never after a publish that
        may have reached the robot (offline, error, timeout): its upload can still come."""
        if pwd:
            try:
                self.store.upload_pwd_drop(obj)
            except OSError:
                pass

    async def get(self, filename, wait=None):
        """JPEG bytes for data/record/ai_image/<id>.jpg, or None (the caller answers 404).
        wait: seconds to wait for the upload from the request (default ANSWER_WITHIN, the cloud call's 15 s limit);
        photo_export passes a longer wait, because the robot can upload the JPEG after that window."""
        # observed (live, fw 4.3.9): the integration sends the name with a leading slash
        m = FILENAME.fullmatch(filename.removeprefix("/")) if isinstance(filename, str) else None
        if m is None:
            log.info("photo name not accepted: %.80r", filename)
            return None
        filename = filename.removeprefix("/")
        cache = self.store.resolve_upload(f"data/record/ai_image/{m[1]}.jpg")
        arrival = self.store.resolve_upload(f"camera/aiimg_{m[1]}.jpg")  # /upload/camera/... (PROTOCOL §6)
        data = await asyncio.to_thread(self._take, cache, arrival)
        if data is not None or not self.request:  # inferred: obstacle_photos off still serves what is on disk
            return data
        async with self._lock:
            start = self._mono()  # the full wait starts once this request holds the lock, not while it queues
            data = await asyncio.to_thread(self._take, cache, arrival)
            if data is not None:
                return data
            obj, pwd = f"aiimg_{m[1]}.jpg", ""
            # before any pwd: asked before (R3), or a pwd request of this photo still in flight: only its upload
            if self.store.ledger_has(filename) or self.store.upload_pwd(obj) is not None:
                log.info("photo asked for before; only its upload can still come")
                return None
            if self._canary():
                try:
                    new = secrets.token_hex(16)
                    if self.store.upload_pwd_set(obj, new, "/" + filename):  # on disk before the send
                        pwd = new
                except OSError:
                    log.info("photo pwd not recorded; fetched without one")
            value = json.dumps({"name": "/" + filename, "object": obj, "pwd": pwd}, separators=(",", ":"))
            try:
                result = await self.robot.call("action", {"siid": 4, "aiid": 6, "in": [{"piid": 10, "value": value}]},
                                               UPLOAD_TIMEOUT, INTERNAL)
            except Denied as e:
                log.info("photo not requested: %s", e)  # R3: asked once already, never again
                self._forget(obj, pwd)
                return None
            except (RobotOffline, RobotError):
                # the pwd stays when the publish may have reached the robot (the guard ledgered it): its upload
                # can still come and is picked up by the late-arrival check on the next call. Not in the ledger:
                # robot.call stopped before the guard (offline), nothing left
                if not self.store.ledger_has(filename):
                    self._forget(obj, pwd)
                log.info("photo request failed")
                return None
            except TimeoutError:
                result = None  # sent: the robot may still upload, so keep watching
            if isinstance(result, dict) and result.get("code", 0) != 0:
                # inferred: -2 (file missing) or -3 (queue full) means no upload is coming
                log.info("robot refused the photo upload, code %.16r", result.get("code"))
                self._forget(obj, pwd)
                return None
            data = await self._watch(cache, arrival, start + ANSWER_WITHIN)
        if data is None and wait is not None:  # the rest of a longer wait does not hold up the next photo's request
            data = await self._watch(cache, arrival, start + wait)
        if data is None:
            log.info("photo not uploaded in time; a late arrival is served on a later call")
        return data

    async def _watch(self, cache, arrival, until):
        while self._mono() < until:
            await asyncio.sleep(POLL)
            data = await asyncio.to_thread(self._take, cache, arrival)
            if data is not None:
                return data
        return None
