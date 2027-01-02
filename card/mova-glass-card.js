// mova-glass-card: Home Assistant card for the MOVA V50 Ultra (mova-local add-on). One file, no dependency.
const VERSION = "0.1.35-scene5";

const BAY_STYLE = `.x50-bay{position:absolute;overflow:hidden;background:linear-gradient(to bottom,#030302,#100f0e 70%,#272220 95%,#100e0c);box-shadow:inset 0 0 12px #000}
.x50-bay img:not([hidden]){display:block;position:absolute;left:-11.1%;top:-114%;width:122.2%;height:222%;max-width:none;max-height:none;filter:brightness(.91) sepia(.14);border-radius:0;margin:0}
`;

const STYLE = `
:host{display:block;height:100%}
.screen{
  --font:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif; --num:ui-rounded,"SF Pro Rounded",var(--font);
  --accent:#0A84FF; --green:#30D158; --red:#FF453A; --amber:#FF9F0A;
  --label:#fff; --label2:rgba(255,255,255,.78); --label3:rgba(255,255,255,.66);
  --txtsh:0 1px 2px rgba(0,0,0,.4);
  /* Liquid Glass: clear glass on controls, regular glass on panels, a faint lensing rim; no painted bevels */
  --g-fill:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.03) 55%),linear-gradient(rgba(22,22,24,.38),rgba(22,22,24,.38));
  --g-filter:blur(12px) saturate(1.8) brightness(1.04);
  --g-shadow:inset 0 0 14px rgba(255,255,255,.05),0 1px 2px rgba(0,0,0,.14),0 10px 28px -6px rgba(0,0,0,.34);
  --g-rim:linear-gradient(135deg,rgba(255,255,255,.62) 0%,rgba(255,255,255,.16) 20%,rgba(255,255,255,.07) 50%,rgba(255,255,255,.16) 80%,rgba(255,255,255,.44) 100%);
  --p-fill:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,0) 45%),linear-gradient(rgba(22,22,24,.44),rgba(22,22,24,.44));
  --p-filter:blur(34px) saturate(1.8) brightness(.96);
  --p-shadow:inset 0 0 30px rgba(255,255,255,.04),0 1px 2px rgba(0,0,0,.14),0 30px 70px -18px rgba(0,0,0,.55);
  --well-fill:rgba(118,118,128,.22);
  --well-shadow:inset 0 0 0 .5px rgba(255,255,255,.06);
  --sep:rgba(255,255,255,.12);
  --fill:rgba(118,118,128,.18); --fill-on:rgba(255,255,255,.2); --on-shadow:inset 0 0 0 .5px rgba(255,255,255,.24),0 2px 10px rgba(0,0,0,.2);
  --tint:rgba(0,113,227,.92); /* a step deeper than #0A84FF: white 13 px text reads 4.5:1 */
  --co-fill:rgba(28,28,30,.62); --co-label:#fff; --co-label2:rgba(255,255,255,.78);
  --r-filter:blur(12px) saturate(1.8) brightness(1.04);
}
/* day: the same glass with a light dim (the dark 38 % dim greys the dark labels on a beige floor); labels darker to keep 4.5:1 */
.screen.day{
  --accent:#007AFF; --green:#28B44C; --amber:#C77700;
  --label:#16181d; --label2:rgba(22,24,29,.76); --label3:rgba(22,24,29,.66);
  --txtsh:none;
  --g-fill:linear-gradient(180deg,rgba(255,255,255,.3),rgba(255,255,255,.08) 55%),linear-gradient(rgba(250,249,247,.42),rgba(250,249,247,.42));
  --g-filter:blur(12px) saturate(1.5) brightness(1.04);
  --g-shadow:inset 0 0 14px rgba(255,255,255,.3),0 1px 2px rgba(50,45,40,.1),0 10px 28px -6px rgba(50,45,40,.22);
  --g-rim:linear-gradient(135deg,rgba(255,255,255,.95) 0%,rgba(255,255,255,.4) 20%,rgba(255,255,255,.18) 50%,rgba(255,255,255,.4) 80%,rgba(255,255,255,.8) 100%);
  --p-fill:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 45%),linear-gradient(rgba(248,247,245,.5),rgba(248,247,245,.5));
  --p-filter:blur(34px) saturate(1.5) brightness(1.02);
  --p-shadow:inset 0 0 30px rgba(255,255,255,.2),0 1px 2px rgba(50,45,40,.1),0 30px 70px -18px rgba(50,45,40,.3);
  --well-fill:rgba(118,118,128,.14);
  --well-shadow:inset 0 0 0 .5px rgba(0,0,0,.04);
  --sep:rgba(30,30,36,.12);
  --fill:rgba(118,118,128,.12); --fill-on:rgba(255,255,255,.92); --on-shadow:0 1px 2px rgba(50,45,40,.08),0 3px 10px rgba(50,45,40,.12);
  --tint:#0068da; /* white 13 px text on the iOS light blue is 4.0:1; this blue gives 5.2:1 */
  --co-fill:rgba(255,255,255,.74); --co-label:#16181d; --co-label2:rgba(22,24,29,.72);
  --r-filter:blur(12px) saturate(1.5) brightness(1.04);
}
/* lens refraction (SVG displacement): Chromium only, switched on by a class when the browser supports it */
.screen.fx{--g-filter:url(#lensP) blur(12px) saturate(1.8) brightness(1.04);--r-filter:url(#lensR) blur(12px) saturate(1.8) brightness(1.04)}
.screen.fx.day{--g-filter:url(#lensP) blur(12px) saturate(1.5) brightness(1.04);--r-filter:url(#lensR) blur(12px) saturate(1.5) brightness(1.04)}
/* Reduce Transparency: solid fills, no blur (selectors outrank .screen.day and .screen.fx) */
@media (prefers-reduced-transparency:reduce){
  .screen.screen.screen{--g-fill:linear-gradient(#2c2c2e,#2c2c2e);--p-fill:linear-gradient(#1c1c1e,#1c1c1e);--co-fill:#2c2c2e;--g-filter:none;--p-filter:none;--r-filter:none}
  .screen.screen.screen.day{--g-fill:linear-gradient(#f2f2f4,#f2f2f4);--p-fill:linear-gradient(#fbfbfc,#fbfbfc);--co-fill:#fff;--g-filter:none;--p-filter:none;--r-filter:none}
  .lg.panel::before,.callout::before,.rl{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  .rl{background:#fff}
}
/* Increase Contrast: stronger secondary labels, a solid rim, darker fills */
@media (prefers-contrast:more){
  .screen.screen.screen{--label2:rgba(255,255,255,.88);--label3:rgba(255,255,255,.74);--g-rim:linear-gradient(rgba(255,255,255,.75),rgba(255,255,255,.75));--fill:rgba(118,118,128,.34)}
  .screen.screen.screen.day{--label2:rgba(22,24,29,.88);--label3:rgba(22,24,29,.8);--g-rim:linear-gradient(rgba(60,60,67,.5),rgba(60,60,67,.5));--fill:rgba(118,118,128,.24)}
}
*{box-sizing:border-box;margin:0;padding:0}
.screen{position:relative;width:100%;height:100%;min-height:300px;overflow:hidden;font-family:var(--font);font-variant-numeric:tabular-nums;color:var(--label);-webkit-font-smoothing:antialiased;background:#1a140f;border-radius:var(--ha-card-border-radius,12px);-webkit-user-select:none;user-select:none}
.screen.day{background:#d9cfc2}
button{font-family:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
button:focus{outline:none}
button:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
button:disabled,.disabled{cursor:default}
button:disabled{opacity:.45}
svg.g{width:20px;height:20px;flex:none;fill:currentColor}
.t{text-shadow:var(--txtsh)}
.sending{animation:pulse 1s ease-in-out infinite}
@keyframes pulse{50%{opacity:.55}}

/* Liquid Glass: material on ::before, rim on ::after, so glass can sit on glass */
.lg{position:relative;isolation:isolate;border-radius:999px}
.lg::before{content:"";position:absolute;inset:0;border-radius:inherit;z-index:-1;pointer-events:none;
  background:var(--g-fill);box-shadow:var(--g-shadow);-webkit-backdrop-filter:var(--g-filter);backdrop-filter:var(--g-filter)}
.lg::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:3;background:var(--g-rim);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.lg.panel::before{background:var(--p-fill);box-shadow:var(--p-shadow);-webkit-backdrop-filter:var(--pf,var(--p-filter));backdrop-filter:var(--pf,var(--p-filter))}
.lg.panel::after{opacity:.8}
/* tiles inside the panel: flat Apple-style fills, no glass on glass */
.lg.stile::before,.lg.nrow::before,.lg.scrow::before,.lg.empty::before,.lg.inset::before{background:var(--fill);box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
.lg.stile::after,.lg.nrow::after,.lg.scrow::after,.lg.empty::after,.lg.inset::after{display:none}
.lg.round::before{-webkit-backdrop-filter:var(--r-filter);backdrop-filter:var(--r-filter)}
.lg.tint{color:#fff}
.lg.tint::before{background:linear-gradient(var(--tint),var(--tint));box-shadow:inset 0 0 14px rgba(255,255,255,.12),0 1px 2px rgba(0,0,0,.16),0 10px 28px -6px rgba(0,40,110,.45)}
.well{position:absolute;inset:0;border-radius:999px;background:var(--well-fill);box-shadow:var(--well-shadow)}
.lens{position:absolute;top:4px;bottom:4px;border-radius:999px;z-index:1;pointer-events:none}
/* selection: neutral white, flat, no blur of its own */
.lens::before{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--fill-on);box-shadow:var(--on-shadow)}
.lens::after{display:none}

.room{position:absolute;inset:0;z-index:0}
.room-photo{display:none;position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.screen.with-photo:is(.away,:not(.photo-away)) .room-photo{display:block}
.screen.with-photo:not(.scene-backdrop):is(.away,:not(.photo-away)) :is(.machine,.ground){visibility:hidden}
.screen.with-photo:is(.away,:not(.photo-away)) .room::after{content:"";position:absolute;inset:0;background:linear-gradient(#000b,transparent 36%,transparent 56%,#000a)}
.screen.day.with-photo:is(.away,:not(.photo-away)) .room::after{background:linear-gradient(#fffe,transparent 36%,transparent 56%,#fffc)}
.scene-backdrop .room{overflow:hidden}
${BAY_STYLE}
.scene-plane{position:absolute;inset:0;mask-composite:intersect}
.screen:not(.x50-scene) .scene-plane{display:contents}
.x50-scene .room{background:#211c18}
.screen.x50-scene .room-photo{object-fit:fill}
.x50-scene :is(.machine,.ground,.scene),.screen:not(.x50-scene.away) .x50-bay{display:none}
.bay-light{position:absolute;pointer-events:none}
.x50-led{display:none;position:absolute;top:-86%;right:1%;width:5%;height:2%;border-radius:50%;background:#c9ecff;box-shadow:0 0 5px 2px #228fff}
.x50-scene[data-service] .x50-led{display:block;opacity:.7}
.x50-scene[data-service=drying] .x50-led{box-shadow:0 0 5px 2px #ffae46;background:#ffedc5}
@media (prefers-reduced-motion:no-preference){
  .x50-scene[data-service] .x50-led{animation:bay-pulse 2.8s ease-in-out infinite alternate}
  @keyframes bay-pulse{from{opacity:.12}to{opacity:.9}}
}
.screen.x50-scene.with-photo .room::after{background:linear-gradient(#000b,transparent 25%,transparent 73%,#000a)}
.screen.x50-scene.day.with-photo .room::after{background:linear-gradient(#fffe,transparent 25%,transparent 73%,#fffc)}
.screen.tall.x50-scene.with-photo .room::after{background:linear-gradient(90deg,#181613c9,transparent 65%)}
.screen.tall.x50-scene.day.with-photo .room::after{background:linear-gradient(90deg,#fff9eeeb,transparent 65%)}

.scene-backdrop .room-photo{max-width:none;max-height:none}
.scene{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.first{position:absolute;inset:0 var(--sar,0px) 0 var(--sal,0px);z-index:1} /* the floor runs to the screen edge, the controls stay out of the iOS side insets (_full) */

/* state, directly on the scene */
.state{position:absolute;left:40px;top:30px;right:auto}
.eyebrow{font-size:13px;font-weight:600;color:var(--label2);letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.state h1{margin-top:6px;font-size:60px;line-height:1;font-weight:700;letter-spacing:-.03em;white-space:nowrap}
.state h1 .pc{font-family:var(--num);font-weight:300;margin-left:14px}
.state h1 .pc u{text-decoration:none;font-size:.5em;font-weight:500;color:var(--label2);margin-left:4px}
.state h1 .ttl.err{color:var(--red)}
.batt{display:inline-block;width:34px;height:17px;margin-left:12px;vertical-align:8px;border-radius:5px;border:1.6px solid var(--label3);position:relative;padding:2px}
.batt::before{content:"";display:block;height:100%;width:var(--bf,100%);border-radius:2.5px;background:var(--green)}
.batt.low::before{background:var(--amber)}
.batt::after{content:"";position:absolute;right:-5px;top:4.5px;width:2.5px;height:5px;border-radius:0 2px 2px 0;background:var(--label3)}
.state p{margin-top:10px;font-size:17px;font-weight:500;color:var(--label2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cap{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px 0 13px;font-size:14px;font-weight:600;white-space:nowrap}

/* Wall placement uses one contact shadow at the visible footprint. */
.plumbed .machine .tank.clean,.plumbed .machine .tank.dirty{display:none}
.plumbed .stiles{grid-template-columns:repeat(auto-fit,minmax(110px,1fr))}
.at-wall .machine .contact,.at-wall .machine .refl{display:none}
.at-wall .ground::before{inset:auto -4% -8px;height:30px;border-radius:35%;filter:blur(7px);
  background:linear-gradient(to top,transparent,rgba(0,0,0,.62) 35%,rgba(0,0,0,.32))}
.at-wall .ground::after{inset:auto 0 -3px;height:9px;border-radius:18%;filter:blur(2px);background:rgba(0,0,0,.78)}
.at-wall.day .ground{opacity:.68}
.at-wall .machine .photo{filter:drop-shadow(0 -3px 8px rgba(0,0,0,.25)) brightness(.8) contrast(1.06)}
.at-wall.day .machine .photo{filter:drop-shadow(0 -3px 7px rgba(0,0,0,.17))}

/* Diffuse overhead light. Follow the artwork's alpha at the wall and
   centre floor contact on the visible footprint, including padded PNGs. */
.scene-backdrop.at-wall .ground::before{inset:auto -9% calc(var(--span)*-.047) -9%;height:calc(var(--span)*.17);
  background:radial-gradient(closest-side,rgba(8,7,9,.75) 15%,rgba(8,7,9,.42) 67%,transparent);filter:blur(calc(var(--span)*.018))}
.scene-backdrop.at-wall .ground::after{inset:auto -1% calc(var(--span)*-.007);height:calc(var(--span)*.025);
  background:linear-gradient(90deg,transparent,#080608 6%,#080608 94%,transparent);filter:blur(calc(var(--span)*.005))}
.scene-backdrop.at-wall .machine .photo{filter:drop-shadow(0 calc(var(--mw)*.028) calc(var(--mw)*.026) rgba(16,12,10,.42)) brightness(.8) contrast(1.05)}
.scene-backdrop.at-wall.day .machine .photo{filter:drop-shadow(0 calc(var(--mw)*.028) calc(var(--mw)*.026) rgba(16,12,10,.28))}
.scene-backdrop.at-wall .machine .refl{display:block;top:0;transform-origin:50% var(--base);transform:scaleY(-.45);
  opacity:.12;filter:blur(calc(var(--mw)*.018)) brightness(.5);
  mask-image:linear-gradient(to bottom,transparent calc(var(--base) - var(--mw)*.26),black var(--base))}

/* the machine */
.machine{position:absolute;left:0;top:0;width:336px;aspect-ratio:900/1085}
.machine img{position:absolute;left:0;top:0;width:100%;height:100%}
.custom-station .machine .tank,.custom-station .machine .halo,.custom-station .machine .occl,
.custom-station .machine .warm,.custom-station .machine .shade{display:none}
.machine .photo{filter:brightness(.80) contrast(1.06) saturate(.95)}
.day .machine .photo{filter:brightness(.99) contrast(1.02)}
.machine .shade{filter:brightness(0);opacity:.55;clip-path:inset(0 round 4%);
  -webkit-mask-image:linear-gradient(115deg,transparent 28%,rgba(0,0,0,.55) 62%,#000 100%);mask-image:linear-gradient(115deg,transparent 28%,rgba(0,0,0,.55) 62%,#000 100%)}
.day .machine .shade{opacity:.22}
.machine .warm{filter:sepia(1) saturate(2.2) hue-rotate(-12deg) brightness(.95);mix-blend-mode:multiply;opacity:.30;clip-path:inset(0 round 4%);
  -webkit-mask-image:linear-gradient(180deg,#000,rgba(0,0,0,.4));mask-image:linear-gradient(180deg,#000,rgba(0,0,0,.4))}
.day .machine .warm{opacity:.06}
.machine .refl{top:100%;transform:scaleY(-1);transform-origin:50% 50%;opacity:.36;filter:blur(2.5px) brightness(.7);
  -webkit-mask-image:linear-gradient(0deg,rgba(0,0,0,.9),transparent 34%);mask-image:linear-gradient(0deg,rgba(0,0,0,.9),transparent 34%)}
.day .machine .refl{opacity:.2;filter:blur(2.5px)}
.contact{position:absolute;left:50%;bottom:-10px;width:118%;height:38px;transform:translateX(-50%);border-radius:50%;
  background:radial-gradient(closest-side,rgba(8,5,3,.75),rgba(8,5,3,.25) 60%,transparent);filter:blur(7px)}
.contact.tight{width:104%;height:22px;bottom:-13px;filter:blur(3.5px);background:radial-gradient(closest-side,rgba(6,4,2,.9),rgba(6,4,2,.4) 70%,transparent)}
.day .contact{background:radial-gradient(closest-side,rgba(60,40,22,.42),rgba(60,40,22,.12) 60%,transparent)}
.day .contact.tight{background:radial-gradient(closest-side,rgba(60,40,22,.55),transparent)}
.occl{position:absolute;left:3%;right:3%;bottom:.6%;height:3.2%;z-index:2;pointer-events:none;mix-blend-mode:multiply;border-radius:0 0 30% 30%/0 0 60% 60%;
  background:linear-gradient(180deg,rgba(0,0,0,0),rgba(40,30,22,.55))}
.day .occl{background:linear-gradient(180deg,rgba(0,0,0,0),rgba(90,70,50,.35))}
/* tank windows: smoked glass in the white body; the liquid has one fixed look per reported state, never a quantity */
.tank{position:absolute;top:12.5%;height:19.5%;width:31%;border-radius:calc(var(--mw,336px)*.03);overflow:hidden;
  background:linear-gradient(180deg,rgba(196,204,212,.5),rgba(226,231,236,.34));
  box-shadow:inset 0 calc(var(--mw,336px)*.008) calc(var(--mw,336px)*.02) rgba(30,36,50,.32),0 0 0 1px rgba(255,255,255,.7)}
.tank.dirty{left:16%}.tank.clean{left:53.5%}
.liq{position:absolute;left:0;right:0;bottom:0;height:62%}
.clean .liq{background:linear-gradient(180deg,rgba(150,205,240,.62),rgba(70,145,210,.84))}
.dirty .liq{height:14%;background:linear-gradient(180deg,rgba(150,135,105,.8),rgba(95,82,62,.92))}
.bag .liq{height:40%;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='3'/%3E%3CfeColorMatrix values='0 0 0 0 .42 0 0 0 0 .40 0 0 0 0 .37 0 0 0 1.4 -.2'/%3E%3C/filter%3E%3Crect width='80' height='80' filter='url(%23f)'/%3E%3C/svg%3E"),linear-gradient(180deg,#a9a299,#7d766c)}
.tank.s-low .liq{height:14%}
.tank.s-warn .liq{height:88%}
.tank.s-off .liq,.tank.s-none .liq{display:none}
/* dust bag and detergent pod sit behind the gold lid (detergent left, bag right): windows cut into it like the water tanks */
.tank.det{left:7.5%;top:42%;width:25.5%;height:23%}
.tank.bag{left:35.5%;top:42%;width:56.5%;height:23%}
.det i:not(.ts){position:absolute;top:12%;width:36%;height:50%;border-radius:calc(var(--mw,336px)*.014);overflow:hidden;background:rgba(255,255,255,.35);box-shadow:inset 0 1px 3px rgba(30,36,50,.3)}
.det i.a{left:9%}.det i.b{right:9%}
.det i:not(.ts)::before{content:"";position:absolute;left:0;right:0;bottom:0;height:62%}
.det i.a::before{background:linear-gradient(180deg,rgba(120,215,205,.75),rgba(25,150,140,.9))}
.det i.b::before{background:linear-gradient(180deg,rgba(205,185,240,.75),rgba(135,105,205,.9))}
.det.s-low i:not(.ts)::before{height:14%}
.det.s-off i:not(.ts)::before,.det.s-none i:not(.ts)::before{display:none}
.det i em{display:none}
.liq::before{content:"";position:absolute;left:0;right:0;top:-1px;height:3px;border-radius:50%;background:rgba(255,255,255,.7)}
.tank::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.5) 0 9%,transparent 10% 62%,rgba(255,255,255,.16) 63% 67%,transparent 68%)}
/* status: one compact glass label per window, icon + word (+ the name when the station is big enough) */
.ts{position:absolute;left:50%;bottom:calc(var(--mw,336px)*.022);transform:translateX(-50%);z-index:2;display:flex;align-items:center;gap:5px;max-width:calc(100% - 8px);
  height:calc(var(--mw,336px)*.06);min-height:20px;padding:0 9px 0 7px;border-radius:999px;font-style:normal;white-space:nowrap;overflow:hidden;
  font-size:clamp(10.5px,calc(var(--mw,336px)*.025),12px);font-weight:600;color:#16181d;letter-spacing:-.005em;
  background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(12px) saturate(1.8);backdrop-filter:blur(12px) saturate(1.8);box-shadow:0 1px 3px rgba(20,24,30,.18)}
.ts s{width:7px;height:7px;border-radius:50%;flex:none;background:#28B44C;text-decoration:none}
.ts span{display:none;font-weight:500;color:rgba(22,24,29,.78)}
.ts span::after{content:" ·"}
.big .ts span{display:inline}
.big .ts{gap:4px;padding:0 8px 0 6px}
.tiny .ts{gap:0;padding:0 5px;min-height:18px;font-size:10px}.tiny .ts s{display:none} /* small phone: the word and the chip colour carry the state */
.ts b{font-weight:700}
.tank.s-low .ts,.tank.s-warn .ts,.tank.s-none .ts{background:rgba(255,179,64,.94);color:#2a1700}
.tank.s-low .ts span,.tank.s-warn .ts span,.tank.s-none .ts span{color:rgba(42,23,0,.8)}
.tank.s-low .ts s,.tank.s-warn .ts s,.tank.s-none .ts s{background:#2a1700}
.tank.s-off .ts{background:rgba(236,236,240,.72)}
.tank.s-off .ts s{background:rgba(22,24,29,.4)}
.tank.s-warn,.tank.s-low,.tank.s-none{box-shadow:inset 0 calc(var(--mw,336px)*.008) calc(var(--mw,336px)*.02) rgba(30,36,50,.32),0 0 0 2px rgba(255,159,10,.85)}
@media (prefers-reduced-transparency:reduce){.ts{background:#fff;-webkit-backdrop-filter:none;backdrop-filter:none}}
/* the dock LED: a thin lit ring, no bloom */
.halo{position:absolute;left:39.8%;top:71.2%;width:21%;height:3.8%;border-radius:50%;box-shadow:0 0 0 1.6px rgba(80,235,130,.95),0 0 6px rgba(60,220,110,.4)}
.away .halo{left:43.5%;top:73.2%;width:13%;height:2.3%;box-shadow:0 0 0 1.3px rgba(80,235,130,.5)}
.unav .halo{display:none}
/* empty bay: a soft cue instead of a hole */
.bayq{position:absolute;left:50%;top:83%;transform:translate(-50%,-50%);z-index:2;display:none;align-items:center;gap:6px;height:calc(var(--mw,336px)*.075);min-height:24px;padding:0 12px 0 10px;border-radius:999px;white-space:nowrap;overflow:hidden;
  font-size:clamp(11px,calc(var(--mw,336px)*.028),14px);font-weight:600;color:#16181d;background:rgba(255,255,255,.8);
  -webkit-backdrop-filter:blur(12px) saturate(1.8);backdrop-filter:blur(12px) saturate(1.8);box-shadow:0 1px 3px rgba(20,24,30,.14)}
.bayq svg.g{width:1.15em;height:1.15em}
.away:not(.unav) .bayq{display:flex}
@media (prefers-reduced-transparency:reduce){.bayq{background:#fff;-webkit-backdrop-filter:none;backdrop-filter:none}}
.ground{position:absolute;pointer-events:none;transform:translateX(-50%)}
.ground::before{content:"";position:absolute;left:-7%;right:-7%;top:-12px;height:50px;border-radius:50%;background:radial-gradient(closest-side,rgba(5,3,2,.62),rgba(5,3,2,.22) 62%,transparent);filter:blur(6px)}
.ground::after{content:"";position:absolute;left:1%;right:1%;top:-2px;height:22px;border-radius:50%;background:radial-gradient(closest-side,rgba(5,3,2,1),rgba(5,3,2,.7) 55%,transparent);filter:blur(2.5px)}
.day .ground::before{background:radial-gradient(closest-side,rgba(70,48,26,.42),rgba(70,48,26,.14) 62%,transparent)}
.day .ground::after{background:radial-gradient(closest-side,rgba(60,40,22,.7),rgba(60,40,22,.25) 60%,transparent)}
.stacts{position:absolute;display:flex;gap:10px;justify-content:center;transform:translateX(-50%)}
.stacts .cap{height:44px;padding:0 15px 0 12px;font-size:14px}
.stacts svg.g{width:17px;height:17px}

/* the one control dock */
.dock{position:absolute;left:24px;right:24px;bottom:20px;height:98px;border-radius:49px;display:flex;align-items:center;gap:14px;padding:0 20px 0 18px}
.dock .vsep{width:1px;align-self:stretch;margin:22px 4px;background:var(--sep);flex:none}
.row{display:flex;align-items:center;gap:12px;flex:none}
.start{text-align:left;display:flex;align-items:center;gap:12px;height:64px;width:256px;padding:0 22px 0 10px;min-width:0}
.start .orb{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;flex:none;background:rgba(255,255,255,.22)}
.start .tx{min-width:0}
.start b{display:block;font-size:20px;font-weight:700;letter-spacing:-.01em;line-height:1.1}
.start small{display:block;font-size:13px;font-weight:500;color:#fff;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rbtn{width:60px;height:60px;border-radius:50%;display:grid;place-items:center;flex:none}
.rbtn svg.g{width:22px;height:22px}
.seg{position:relative;height:52px;display:flex;padding:4px;flex:none}
.seg button{position:relative;z-index:2;font-size:14.5px;font-weight:600;color:var(--label2);padding:0 15px;white-space:nowrap;min-height:44px}
.seg button.on{color:var(--label);font-weight:700}
.seg button:disabled{opacity:.5}
.slider{position:relative;flex:1;min-width:0;padding:0 4px;touch-action:none}
.slider.disabled{opacity:.45}
.shead{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;font-weight:600;color:var(--label2);margin:0 2px 9px}
.shead b{color:var(--label);font-size:15px;font-weight:700}
.track{position:relative;height:18px;margin:0 12px;cursor:pointer}
.track::after{content:"";position:absolute;left:-12px;right:-12px;top:-14px;bottom:-14px}
.track .well{inset:0}
.fillv{position:absolute;left:0;top:4px;bottom:4px;border-radius:999px;background:#fff}
.day .fillv{background:#2c2f36}
.dt{position:absolute;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;background:var(--label3);z-index:1}
.thumb{position:absolute;top:50%;width:44px;height:28px;margin:-14px 0 0 -22px;z-index:2;border-radius:999px;background:#fff;box-shadow:0 .5px 1px rgba(0,0,0,.14),0 4px 12px rgba(0,0,0,.3)}
.ticks{position:relative;height:16px;margin:8px 12px 0;font-size:11.5px;font-weight:600;color:var(--label3)}
.ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.ticks span:first-child{transform:none}.ticks span:last-child{transform:translateX(-100%)}
.ticks span:nth-child(2){transform:translateX(-40%)}.ticks span:nth-child(3){transform:translateX(-60%)} /* clear of the end labels on a narrow slider */
.ticks .on{color:var(--label)}
.day .ticks,.day .shead{color:var(--label2)} .day .ticks .on{color:var(--label)}
.screen:not(.day) .dock .rbtn{color:#fff}
/* medium width: the dock takes two rows */
.mid .dock{height:auto;flex-wrap:wrap;border-radius:36px;padding:14px 18px;row-gap:12px}
.mid .dock .vsep.v2{display:none}
.mid .dock .seg.mode{order:5;flex:1 1 100%;justify-content:space-between}
.mid .dock .seg.mode button{flex:1}
.mid .ptabs svg.g{display:none}
.mid .ptabs button{padding:0 12px}
.mid .dnd{padding:0 11px 0 10px}
/* iPhone Duo open screen (both sides >= 600 px, under 1000 wide): the desktop layout, tightened */
.compact .state h1{font-size:48px}.compact:not(.tall) .state h1{font-size:42px}
.compact .state p,.compact:not(.tall) .state h1{white-space:normal} /* wrap rather than run under the panel; _update() re-lays out when the height changes */
.compact .ts{font-size:11px}
.compact .ring{width:72px;height:72px}.compact .ring b{font-size:22px}.compact .rname{font-size:12.5px}
.compact .joy{width:132px;height:132px}.compact .dside{width:150px}.compact .dgrid{gap:14px}
/* 0.1.17: Duo open on its side: a smaller panel header and station buttons sized to the column, so the station can grow */
.compact:not(.tall) .phead{height:42px}
.compact:not(.tall) .ptabs{height:42px}
.compact:not(.tall) .ptabs button{min-height:34px;height:34px;padding:0 11px;font-size:13.5px}
.compact:not(.tall) .dnd{height:38px;font-size:12.5px}
.compact:not(.tall) .stacts{gap:8px}
.compact:not(.tall) .stacts .cap{height:40px;padding:0 13px 0 11px;font-size:13.5px}
.compact:not(.tall) .stile{height:68px;padding:11px 14px} /* both rows of station tiles whole without scrolling */
/* 0.1.18: the plan fills the panel; the room callout replaces the footer line (_callout) */
.compact:not(.tall) .pane.map{top:66px}
.compact:not(.tall) .callout{height:52px}
.pfoot.under{visibility:hidden}
.stacts.noicon svg.g{display:none} /* still too wide for the column: the words alone */
.compact.zoning .pfoot .f2{display:none} /* the zone hint needs the whole footer, as on the phone */
/* portrait: state and station on top, the panel full width under them */
.tall .main{left:16px;right:16px} /* in CSS, not only inline: the plan is drawn once before _layout(), and 648 px would leave it no width */
.tall .dock{left:16px;right:16px;padding:14px;gap:12px}
/* 0.1.16: on a tablet the panel and the bar run on under the iOS side column to the screen edge; the panel's header row
   (tabs, quiet hours) keeps clear of the clock at the top of the column. The rest of the layout is measured without it (_full) */
.screen:not(.phone):not(.tall) .main{right:calc(24px - var(--sar,0px))}
.screen:not(.phone):not(.tall) .dock{left:calc(24px - var(--sal,0px));right:calc(24px - var(--sar,0px))}
.screen:not(.phone):not(.tall) .phead{padding-right:var(--sar,0px)}
.tall .dock .row{gap:8px}.tall .dock .vsep{display:none} /* room for the suction ticks */
.tall .dock .rbtn{width:52px;height:52px}
.tall .start{width:226px;padding-right:14px}
.phone.narrow .rbtn{width:52px;height:52px}
.phone.narrow .start{padding-right:14px}

/* right half: one panel, tabs on top */
.main{position:absolute;left:648px;right:24px;top:24px;bottom:136px;border-radius:38px;padding:16px}
.phead{display:flex;justify-content:space-between;align-items:center;height:48px;gap:10px}
.ptabs{height:48px;min-width:0}
.ptabs button{min-height:40px;height:40px}
.ptabs button{display:flex;align-items:center;gap:7px;padding:0 16px 0 13px;font-size:15px}
.ptabs svg.g{width:18px;height:18px}
.dnd{height:44px;padding:0 13px 0 11px;font-size:13px;gap:7px;color:var(--label2);flex:none}
.dnd svg{width:14px;height:14px}
.dnd b{color:var(--label);font-weight:650}
.dnd.off{opacity:.55}
.dnd.off b{text-decoration:line-through;text-decoration-thickness:1px}
.ptitle{display:none}
.pane{display:none;position:absolute;left:16px;right:16px;top:76px;bottom:16px}
.tab-map .pane.map,.tab-drive .pane.drive,.tab-shortcuts .pane.shorts,.tab-care .pane.care{display:block}
.pane.care,.pane.shorts{overflow-y:auto;overflow-x:hidden;scrollbar-width:none}
.pane.care::-webkit-scrollbar,.pane.shorts::-webkit-scrollbar{display:none}

/* map: the plan is a lit model on the glass, no box */
.planwrap{position:absolute;left:0;right:0;top:0;bottom:40px}
.plan{position:absolute;touch-action:none}
.plan canvas{position:absolute;display:block;pointer-events:none}
.screen:not(.day) .plan canvas.house{filter:brightness(.97) contrast(1.03)}
.plan .glow{position:absolute;inset:-6%;border-radius:40px;pointer-events:none;background:radial-gradient(closest-side,rgba(255,236,205,.16),rgba(255,236,205,0));filter:blur(10px)}
.day .plan .glow{display:none}
.plan>svg{position:absolute;left:0;top:0;overflow:visible;cursor:pointer}
.zoning .plan>svg{cursor:crosshair}
.sel{fill:none;stroke:rgba(255,255,255,.95);stroke-width:1.6;filter:drop-shadow(0 0 2px rgba(10,132,255,1)) drop-shadow(0 0 8px rgba(10,132,255,.8))}
.cur{fill:rgba(10,132,255,.12);stroke:rgba(120,190,255,.9);stroke-width:1.2;stroke-dasharray:5 4}
.zone{fill:rgba(10,132,255,.16);stroke:#fff;stroke-width:1.6;stroke-dasharray:6 4;filter:drop-shadow(0 0 3px rgba(10,132,255,.9))}
.anchor{fill:#fff;stroke:var(--accent);stroke-width:3}
.lbls{position:absolute;left:0;top:0;pointer-events:none}
.rl{position:absolute;transform:translate(-50%,-50%);height:22px;padding:0 9px;border-radius:999px;display:flex;align-items:center;white-space:nowrap;
  font-size:12px;font-weight:650;letter-spacing:.005em;color:#1d2026;background:rgba(255,255,255,.84);
  -webkit-backdrop-filter:blur(12px) saturate(1.8);backdrop-filter:blur(12px) saturate(1.8);box-shadow:0 1px 3px rgba(40,30,20,.22)}
.rl.v{transform:translate(-50%,-50%) rotate(-90deg)}
.rl.done::after{content:"";width:6px;height:6px;border-radius:50%;margin-left:6px;background:var(--green)}
.rl.cur{background:#0068da;color:#fff;box-shadow:0 1px 3px rgba(0,30,80,.3)}
.callout{position:absolute;display:none;align-items:center;gap:10px;height:56px;padding:0 6px 0 16px;border-radius:999px;color:var(--co-label);white-space:nowrap;z-index:4;max-width:calc(100% + 12px)}
.callout.on{display:flex}
.callout::before{background:linear-gradient(var(--co-fill),var(--co-fill))!important;-webkit-backdrop-filter:blur(30px) saturate(1.8)!important;backdrop-filter:blur(30px) saturate(1.8)!important}
.callout .ct{min-width:0}
.callout b{display:block;font-size:15.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis}
.callout small{display:block;font-size:12.5px;font-weight:500;color:var(--co-label2);overflow:hidden;text-overflow:ellipsis}
.callout .go{height:44px;padding:0 18px;font-size:15px;font-weight:700;flex:none}
.callout .x{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--co-label2)}
.maptools{position:absolute;display:flex;flex-direction:column;gap:10px;z-index:3}
.maptools .rbtn{width:46px;height:46px}
.maptools .rbtn svg.g{width:19px;height:19px}
.maptools .rbtn[aria-pressed="true"]{color:var(--label)}
.maptools .rbtn[aria-pressed="true"]::before{background:var(--fill-on);box-shadow:var(--on-shadow)}
.volpop{position:absolute;display:none;align-items:center;gap:12px;height:56px;padding:0 18px;border-radius:28px;z-index:5;width:260px}
.volpop.on{display:flex}
.volpop span{font-size:13px;font-weight:600;color:var(--label2);white-space:nowrap}
.volpop b{font-family:var(--num);font-size:14px;font-weight:700;width:34px;text-align:right}
.volpop input{flex:1;min-width:0;height:44px;accent-color:var(--accent);background:transparent}
.banner{position:absolute;left:50%;top:0;transform:translateX(-50%);height:30px;padding:0 14px;font-size:12.5px;font-weight:650;display:none;align-items:center;gap:6px;z-index:4;color:#fff}
.banner.on{display:flex}
.floors{position:absolute;left:0;top:0;max-width:100%;overflow-x:auto;scrollbar-width:none;height:44px;padding:3px;border-radius:22px;display:none;gap:2px;z-index:4}.floors.on{display:flex}
.floors button{border:0;background:transparent;color:var(--label);font:inherit;font-size:13.5px;font-weight:600;min-width:44px;height:38px;padding:0 13px;border-radius:19px;cursor:pointer;white-space:nowrap;display:flex;align-items:center;gap:6px}
.floors button[aria-pressed=true]{background:rgba(127,127,135,.32)}.floors i{width:7px;height:7px;border-radius:50%;background:#0A84FF}
.planwrap:has(.callout.on) .floors,.zoning .floors{visibility:hidden}
.planwrap:has(.floors.on) .banner{top:48px}.banner{pointer-events:none}
.banner{white-space:nowrap}
.phone .banner .more{display:none}
.banner{color:#2a1700}
.banner::before{background:linear-gradient(rgba(255,179,64,.94),rgba(255,179,64,.94))!important} /* dark text on amber: white on amber is about 3:1 */
.hint{position:absolute;left:50%;top:0;transform:translateX(-50%);font-size:13px;font-weight:600;color:var(--label2);display:none;white-space:nowrap}
.zoning .hint{display:block}
.pfoot{position:absolute;left:6px;right:6px;bottom:0;height:34px;display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13.5px;font-weight:500;color:var(--label2)}
.pfoot span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pfoot b{color:var(--label);font-weight:650}
.pfoot .hist{flex:none;max-width:45%;field-sizing:content;font:inherit;color:var(--label);background:transparent;border:0;cursor:pointer}
/* what a clean found: layers, pins, the sheet of one object */
.laypop{position:absolute;display:none;flex-direction:column;gap:2px;padding:8px;border-radius:24px;z-index:5;width:236px}
.laypop.on{display:flex}
.maptools .rbtn[hidden]{display:none}
.laypop button{display:flex;align-items:center;gap:10px;height:44px;padding:0 10px;border-radius:14px;font-size:14px;font-weight:600;color:var(--label);text-align:left}
.laypop button small{margin-left:auto;font-size:12.5px;font-weight:500;color:var(--label2);white-space:nowrap}
.laypop button i{width:12px;height:12px;border-radius:50%;flex:none;border:2px solid currentColor;opacity:.55}
.laypop button[aria-pressed="true"] i{background:var(--accent);border-color:var(--accent);opacity:1}
.laypop button:disabled{opacity:.45}
.laypop .key{display:flex;gap:10px;flex-wrap:wrap;padding:4px 10px 6px;font-size:12px;font-weight:600;color:var(--label2)}
.laypop .key span::before{content:"";display:inline-block;width:14px;height:4px;border-radius:2px;margin-right:5px;vertical-align:middle;background:var(--c)}
.find{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);display:none;gap:14px;align-items:center;padding:10px;border-radius:24px;z-index:6;width:min(430px,calc(100% - 12px));box-sizing:border-box;color:var(--co-label)}
.find.on{display:flex}
.find::before{background:linear-gradient(var(--co-fill),var(--co-fill))!important;-webkit-backdrop-filter:blur(30px) saturate(1.8)!important;backdrop-filter:blur(30px) saturate(1.8)!important}
.find .ph{flex:none;width:168px;aspect-ratio:4/3;border-radius:16px;overflow:hidden;display:grid;place-items:center;text-align:center;font-size:12.5px;font-weight:500;color:var(--co-label2);background:rgba(118,118,128,.22);padding:0}
.find .ph img{width:100%;height:100%;object-fit:cover;display:block}
.find .fd{min-width:0;flex:1}
.find .fd b{display:block;font-size:16px;font-weight:700}
.find .fd small{display:block;margin-top:2px;font-size:13px;font-weight:500;color:var(--co-label2)}
.find .nav span{white-space:nowrap}.find.up{bottom:auto;top:6px}.phone .find .ph{width:132px}
.find .nav{display:flex;align-items:center;gap:2px;margin:6px 0 0 -10px;font-size:13px;font-weight:600;color:var(--co-label2)}
.find .nav button,.find .x{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--co-label2);font-size:22px}
.find .x{align-self:flex-start}
.find.big{flex-direction:column;align-items:stretch}.find.big .ph{width:100%}.find.big .x{position:absolute;right:12px;top:12px;background:rgba(0,0,0,.45);color:#fff}
.setup{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:30px;font-size:15px;line-height:1.5;color:var(--label2)}
.setup b{color:var(--label)}

/* drive */
.drv{position:absolute;inset:0;display:flex;flex-direction:column}
.cam{position:relative;flex:1 1 auto;min-height:120px;max-height:56%;border-radius:24px;overflow:hidden;background:#0d0b0a;box-shadow:0 12px 30px -10px rgba(0,0,0,.5)}
.cam .poster{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;
  background:radial-gradient(80% 70% at 50% 40%,rgba(80,90,110,.35),rgba(10,12,16,.9)),#0d0f13;color:rgba(255,255,255,.7);font-size:13px;font-weight:500}
.cam .poster .lg{color:#fff;height:48px;padding:0 20px 0 16px;font-size:15px;font-weight:700}
.cam .stream{position:absolute;inset:0}
.cam .stream:empty{display:none}
.cam .stream>:not(.lg){width:100%;height:100%;object-fit:cover;display:block}
.live{position:absolute;left:14px;top:14px;height:30px;padding:0 13px 0 11px;font-size:13px;font-weight:700;color:#fff;display:flex;align-items:center;gap:7px;z-index:2}
.live i{width:8px;height:8px;border-radius:50%;background:var(--red)}
.camx{position:absolute;right:12px;top:10px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;z-index:2}
.cbtn{position:absolute;bottom:12px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;z-index:2}
.cbtn.m{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.cam .cbtn.s{left:calc(50% - 103px)}
.cam .cbtn.m{left:calc(50% - 49px)}
.cam .cbtn.p{left:calc(50% + 5px)}
.cam .cbtn.bgshot{left:calc(50% + 59px)}
.room-shot{position:fixed;inset:0;margin:auto;width:min(510px,94vw);max-height:92vh;max-height:92dvh;overflow:auto;
  border:1px solid #ffffff2e;border-radius:22px;background:#1c1e22;color:white;box-shadow:0 12px 60px #0007;
  padding:18px;font:14px/1.4 system-ui,sans-serif;color-scheme:dark;overscroll-behavior:contain}
.room-shot::backdrop{background:#0009}
.room-shot h2{font-size:19px;font-weight:650}
.room-shot canvas{width:100%;display:block;touch-action:none;border-radius:12px;cursor:grab;margin-top:12px}
.room-shot canvas:active{cursor:grabbing}
.room-shot p{font-size:13px;color:#c5cad1;margin:7px 0}
.room-shot label{display:flex;align-items:center;gap:12px;min-height:42px}
.room-shot label span{width:115px}
.room-shot input,.room-shot select{min-width:0;flex:1;accent-color:#5badff}
.room-shot select{padding:7px;border-radius:8px;font:inherit}
.room-shot footer{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:10px;margin-top:16px}
.room-shot button{background:#34373d;border-radius:22px;padding:0 16px;min-height:44px;font-size:14px;font-weight:600}
.room-shot button:last-child{background:#0668ce}
.room-shot :focus-visible{outline:2px solid #85c7ff;outline-offset:2px}
.cbtn[aria-pressed="true"]::before{background:rgba(255,255,255,.34)}
.cbtn.m[aria-pressed="true"]::before{background:var(--red)}
.cbtn:disabled{opacity:.45}
.cbtn:focus-visible{outline:2px solid #fff;outline-offset:2px}
.camn{position:absolute;left:50%;bottom:66px;transform:translateX(-50%);max-width:calc(100% - 24px);height:30px;padding:0 13px;font-size:13px;font-weight:600;color:#fff;display:flex;align-items:center;white-space:nowrap;z-index:2}
.camn:empty{display:none}
.dgrid{display:flex;align-items:center;gap:18px;margin-top:18px;flex:none}
.joy{position:relative;width:150px;height:150px;flex:none;border-radius:50%;touch-action:none;cursor:grab}
.joy .well{border-radius:50%}
.joy svg.chev{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:var(--label3);stroke-width:3;stroke-linecap:round;stroke-linejoin:round;z-index:1;pointer-events:none}
.joy svg.chev .lit{stroke:var(--label)}
.joy .puck{position:absolute;left:50%;top:50%;width:66px;height:66px;margin:-33px 0 0 -33px;border-radius:50%;z-index:2;pointer-events:none}
.joy.disabled{opacity:.45;cursor:default}
.day .joy .puck::before{background:rgba(255,255,255,.86)!important}
.dside{display:flex;flex-direction:column;gap:12px;width:172px;flex:none}
.dside .seg{height:52px}
.dside .seg button{flex:1;padding:0 8px;font-size:14.5px}
.stop{height:48px;display:flex;align-items:center;justify-content:center;gap:9px;font-size:16px;font-weight:700}
.stop i{width:13px;height:13px;border-radius:3px;background:var(--red)}
.inset{position:relative;flex:1;height:172px;border-radius:24px;min-width:0}
.inset canvas{position:absolute;left:8px;top:8px;width:calc(100% - 16px);height:calc(100% - 16px)}

/* care + shortcuts */
.ctitle{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:4px 6px 12px}
.ctitle b{font-size:19px;font-weight:700;letter-spacing:-.01em;white-space:nowrap}
.ctitle span{font-size:13.5px;font-weight:500;color:var(--label2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rings{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.ring{position:relative;width:88px;height:88px;margin:0 auto}
.ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring circle{fill:none;stroke-width:6.5;stroke-linecap:round}
.ring .bgc{stroke:rgba(255,255,255,.14)}
.day .ring .bgc{stroke:rgba(40,30,20,.1)}
.ring b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--num);font-size:26px;font-weight:700;letter-spacing:-.03em}
.ring b u{text-decoration:none;font-size:.5em;font-weight:600;color:var(--label2);margin-left:1px}
.rname{text-align:center;font-size:13.5px;font-weight:600;color:var(--label2);margin-top:10px;white-space:nowrap}
.rhrs{text-align:center;font-size:12px;font-weight:500;color:var(--label3);margin-top:2px;white-space:nowrap}
.stiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:10px}
.stile{border-radius:22px;padding:14px 14px 14px;height:92px;display:flex;flex-direction:column;justify-content:space-between;min-width:0}
.stile b{font-family:var(--num);font-size:22px;font-weight:700;letter-spacing:-.02em;line-height:1;display:flex;align-items:center;gap:8px;white-space:nowrap}
.stile b i{width:9px;height:9px;border-radius:50%;flex:none;background:var(--green)}
.stile.warn b i{background:var(--amber)}
.stile.off b i{background:var(--label3)}
.stile span{font-size:13px;font-weight:600;color:var(--label2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nlist{display:flex;flex-direction:column;gap:10px}
.nrow{display:flex;align-items:center;gap:14px;min-height:60px;border-radius:30px;padding:8px 20px}
.nrow .dot{width:10px;height:10px;border-radius:50%;flex:none;background:currentColor}
.nrow div{flex:1;min-width:0}
.nrst{flex:none;min-height:44px;padding:0 16px;margin-right:-10px;border:0;border-radius:22px;background:var(--fill);color:inherit;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.nrst.arm{background:#C62828;color:#fff}
.nrst.send{opacity:.6}
.nrow b{display:block;font-size:16px;font-weight:700}
.nrow select{flex:none;max-width:55%;min-height:44px;font:inherit;font-size:16px;font-weight:600;color:var(--label);background:transparent;border:0;cursor:pointer;text-align:right;text-align-last:right}
.nrow select option{color:#000;background:#fff}
.washbox[hidden]{display:none}
.nrow small{display:block;font-size:13px;font-weight:500;color:var(--label2);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shlist{display:flex;flex-direction:column;gap:12px}
.scrow{display:flex;align-items:center;gap:18px;min-height:84px;border-radius:30px;padding:12px 14px 12px 22px}
.sct{flex:1;min-width:0}
.sct b{display:block;font-size:19px;font-weight:700;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sct small{display:block;font-size:13.5px;font-weight:500;color:var(--label2);margin-top:4px}
.play{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;flex:none}
.empty{border-radius:30px;padding:28px 26px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.empty b{font-size:19px;font-weight:700}
.empty span{font-size:14px;font-weight:500;color:var(--label2);line-height:1.45}
.sched{display:flex;align-items:center;gap:8px;margin:16px 6px 4px;font-size:14.5px;color:var(--label2);font-weight:500;width:calc(100% - 12px);min-height:44px;text-align:left}
.sched svg.g{width:17px;height:17px}
.sched b{color:var(--label);font-weight:650}
.sched .chev{margin-left:auto;transition:transform .2s}
.sched[aria-expanded="true"] .chev{transform:rotate(90deg)}
/* schedules: the Schedule line opens the list and the form under it */
.sk{display:flex;flex-direction:column;gap:10px;margin:6px 0 8px}
.sk:empty{display:none}
.skrow{display:flex;align-items:center;gap:10px;min-height:68px;border-radius:26px;padding:10px 10px 10px 20px}
.skrow .sct b{font-size:17px}
.skrow .sct small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.skrow.off .sct{opacity:.6}
.sw{position:relative;width:51px;height:31px;border-radius:16px;background:var(--fill);flex:none}
.sw::after{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.25);transition:transform .2s}
.sw[aria-checked="true"]{background:var(--green)}
.sw[aria-checked="true"]::after{transform:translateX(20px)}
.skb{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--label2)}
.skb.arm{color:#fff;background:var(--red)}
.skadd{align-self:flex-start;color:var(--label)}
.skf{border-radius:26px;padding:16px 18px;display:flex;flex-direction:column;gap:12px;font-size:14.5px;font-weight:500}
.skf>b{font-size:17px;font-weight:700}
.skf label,.skf .skl{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px}
.skf select,.skf input[type=time]{font:inherit;color:var(--label);background:var(--fill);border:0;border-radius:10px;padding:6px 10px;min-height:36px;max-width:60%;-webkit-user-select:auto;user-select:auto}
.skf select option{color:#000}
.skf small{color:var(--label2);font-size:13px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{min-height:36px;min-width:44px;padding:0 13px;border-radius:18px;background:var(--fill);color:var(--label);font-size:14px;font-weight:600}
.chip[aria-pressed="true"]{background:var(--tint);color:#fff}
.skacts{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.skacts .lg{height:44px}
.skn{font-size:13.5px;font-weight:500;color:var(--label2);margin:0 6px;line-height:1.4}
.skn:empty{display:none}
.lg.skrow::before,.lg.skf::before{background:var(--fill);box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
.lg.skrow::after,.lg.skf::after{display:none}
.phsh{display:none}

/* phone tab bar */
.tabbar{display:none}
.phone .state{left:22px;right:22px;top:16px}
.phone .eyebrow{display:none}
.phone .state h1{font-size:44px;margin-top:0}
.phone .state h1 .pc{margin-left:10px}
.phone .batt{width:28px;height:14px;vertical-align:7px;margin-left:8px}
.phone .batt::after{top:3.5px;height:4px}
.phone .state p{font-size:15px;margin-top:8px}
.phone .stacts{gap:8px}
.phone .stacts .cap{padding:0 13px 0 10px;font-size:13.5px}
.phone .main{display:none}
.phone .dock{left:16px;right:16px;top:auto;bottom:96px;height:auto;flex-direction:column;align-items:stretch;gap:16px;padding:0;border-radius:0}
.phone .dock::before,.phone .dock::after,.phone .dock .vsep{display:none}
.phone .dock .row{gap:10px}
.phone .start{flex:1;width:auto;height:60px}
.phone .seg.mode{height:52px}
.phone .seg.mode button{flex:auto;padding:0 6px;font-size:13px}
.phone .slider{padding:0 2px}
.phone.day .dock{--label2:rgba(22,24,29,.92);--label3:rgba(22,24,29,.88)} /* no glass under the phone controls: the floor is the backdrop */
/* short landscape phone (iPhone Duo outer screen on its side): station in a left column, controls in a right one */
.phone.land .dock{left:39%}
.phone.land .dock .rbtn{width:52px;height:52px}.phone.land .start{padding-right:14px} /* as .narrow: "Whole house · 9 rooms" fits at 620 px */
.phone.land .ts{font-size:11px}
.low .state p,.low .state h1{white-space:normal} /* iPhone on its side: the header keeps to the station column, clear of the station buttons above Start */
/* landscape phone tabs. map: the plan is narrow and centred, so its callout band shares the title row (kept between title and chip by _callout) */
.phone.land .pane.map{top:14px}.phone.land .phead{position:relative;z-index:5}.phone.land .callout{max-width:none}
.phone.low .planwrap{bottom:0}.phone.low .pfoot{right:auto;max-width:34%} /* iPhone: the footer sits beside the plan */
/* drive: one row of controls under the camera; on the iPhone, camera left and controls right. All above the tab bar */
.phone.land .dgrid{flex-wrap:nowrap}.phone.land .dside{flex:0 0 150px;min-width:0}.phone.land .inset{flex:1 1 0;height:132px}
.phone.low .drv{flex-direction:row;align-items:center;gap:14px}.phone.low .cam{max-height:none;align-self:stretch}
.phone.low .dgrid{margin-top:0}.phone.low .inset{flex:0 0 140px;height:150px}
.phone .tabbar{display:flex;position:absolute;left:16px;right:16px;bottom:16px;height:64px;padding:4px;z-index:6}
.tab{position:relative;z-index:2;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px;font-weight:600;color:var(--label);min-width:0}
.tab svg.g{width:24px;height:24px}
.tab.on{color:var(--label);font-weight:700}
.phone.pt-map .main,.phone.pt-drive .main,.phone.pt-care .main{display:block;left:8px;right:8px;top:8px;bottom:92px;border-radius:30px;padding:14px}
.phone.pt-map .state,.phone.pt-map .machine,.phone.pt-map .stacts,.phone.pt-map .dock,.phone.pt-map .ground,
.phone.pt-drive .state,.phone.pt-drive .machine,.phone.pt-drive .stacts,.phone.pt-drive .dock,.phone.pt-drive .ground,
.phone.pt-care .state,.phone.pt-care .machine,.phone.pt-care .stacts,.phone.pt-care .dock,.phone.pt-care .ground{display:none}
.phone .ptabs{display:none}
.phone .ptitle{display:block;font-size:28px;font-weight:700;letter-spacing:-.02em;padding-left:6px}
.phone .pane{top:66px;left:14px;right:14px;bottom:14px}
.phone .maptools{gap:8px}
.phone .maptools .rbtn{width:44px;height:44px}
.phone .pfoot .f2{display:none}.phone .pfoot .hist{max-width:68%}
.phone .callout{height:52px}
.phone .callout b{font-size:15px}
.phone .callout .go{height:44px;padding:0 16px}
.phone .rings{grid-template-columns:repeat(3,1fr);row-gap:14px}
.phone .ring{width:76px;height:76px}
.phone .ring b{font-size:22px}
.phone .phsh{display:block}
.phone .dgrid{flex-wrap:wrap;gap:12px;justify-content:center}
.phone .dgrid{flex-wrap:wrap;row-gap:14px}
.phone .inset{flex:1 1 100%;height:150px}
.phone .joy{width:132px;height:132px}
.phone .dside{width:auto;flex:1;min-width:150px}
/* cover: the folded iPhone Duo's outer screen held upright. iOS keeps its camera and clock in the top right corner (--sar wide, 152 px high);
   everything runs the full width, only the header stays left of that corner */
.cover .first{right:0}
.cover .state{top:16px;right:calc(var(--sar,0px) + 2px)} /* Apple's default text sizes: Large Title 34, Headline 17, Subhead 15, Footnote 13, Caption 12 and 11 */
.cover .state h1{font-size:40px;line-height:46px;letter-spacing:-.02em;white-space:normal}
.cover .state h1 .pc u{font-size:.6em;margin-left:2px}
.cover .state p{font-size:15px;line-height:20px;margin-top:1px;white-space:normal}
/* the station's buttons stand in a column under the clock, where the Duo keeps secondary controls: a 48 px disc over its name */
.cover .stacts{flex-direction:column;align-items:center;gap:14px;width:84px;transform:none}
.cover .stacts .cap{flex-direction:column;justify-content:flex-start;gap:5px;width:100%;height:auto;min-height:66px;padding:0;font-size:12px;line-height:16px;border-radius:24px}
.cover .stacts .cap::before,.cover .stacts .cap::after{inset:0 auto auto 18px;width:48px;height:48px;border-radius:50%}
.cover .stacts svg.g{width:21px;height:21px;margin:13.5px 0;flex:none}
/* the controls in one sheet of glass */
.cover .dock{left:12px;right:12px;bottom:84px;gap:10px;padding:12px;border-radius:34px}
.cover .dock::before,.cover .dock::after{display:block}
.cover .start{height:52px;padding-left:7px}.cover .start .orb{width:38px;height:38px}.cover .start b{font-size:17px;line-height:20px}.cover .start small{font-size:13px;line-height:17px;margin:0}
.cover .dock .rbtn{width:52px;height:52px}
.cover .seg.mode{height:44px}.cover .seg.mode button{font-size:14px;min-height:36px}.cover .seg button::after{content:"";position:absolute;inset:-4px 0} /* 44 px to tap */
.cover .srow .seg button{min-width:44px}.cover .tg::after{content:"";position:absolute;inset:-7px 0}.cover .pane .rhrs{color:var(--label2)}
/* suction on one line: name, track, value */
.cover .dock .slider{display:flex;align-items:center;gap:14px;height:36px;padding:0 6px}
.cover .shead{display:contents;font-size:15px}.cover .shead b{order:3;font-size:15px;min-width:66px;text-align:right}
.cover .track{flex:1}.cover .ticks{display:none}
.cover .tabbar{left:12px;right:12px;bottom:12px;height:62px}
/* a page: its title and the quiet hours on one line at the very top, its content right under it, only the clock's corner kept free;
   the scrolling edges fade, so no line of text is cut across */
.cover .phead{height:58px;justify-content:flex-start;gap:14px;padding:8px var(--sar,0px) 0 20px}
.cover .ptitle{font-size:40px;line-height:46px;padding:0}
.cover.phone.phone .main{left:12px;right:12px;bottom:84px;padding:0}
.cover .dnd{font-size:15px;padding:0 16px 0 13px;margin:0}
.cover .pane{top:58px;left:0;right:0;bottom:0;padding:8px 14px 18px}
.cover .pane.care,.cover .pane.settings{--ft:0px;--fb:0px;
  -webkit-mask-image:linear-gradient(180deg,transparent 0,#000 var(--ft),#000 calc(100% - var(--fb)),transparent 100%),radial-gradient(ellipse 84px 112px at 100% 22px,transparent 78%,#000);-webkit-mask-composite:source-in;
  mask-image:linear-gradient(180deg,transparent 0,#000 var(--ft),#000 calc(100% - var(--fb)),transparent 100%),radial-gradient(ellipse 84px 112px at 100% 22px,transparent 78%,#000);mask-composite:intersect}
.cover .pane.ft{--ft:44px}.cover .pane.fb{--fb:52px}
.cover .planwrap{left:10px;right:10px;top:4px;bottom:36px}.cover .callout{max-width:410px}.cover .pfoot{left:20px;right:200px;bottom:8px;height:28px}
.cover .planwrap:has(.callout.on) .maptools,.cover.zoning .pfoot{visibility:hidden}.cover .hint{left:10px;top:auto;bottom:-24px;transform:none;font-size:15px;line-height:20px} /* the bottom row says one thing at a time */
.cover .maptools{flex-direction:row;gap:12px}.cover .volpop{max-width:calc(100% - 8px)}
.cover .drv{inset:8px 14px 14px}.cover .drv>:first-child{margin-right:62px;max-height:none}
.cover .pane>.ctitle:first-child,.cover .sets>.ctitle:first-child,.cover .sets>.ctitle:first-child+*>.srow:first-child,.cover .sets>.ctitle:first-child+.srow{margin-right:62px}
.cover .rings>:nth-child(3){grid-column:1} /* two beside the clock, three under it */
.cover .maptools .rbtn{width:52px;height:52px}.cover .maptools .rbtn svg.g{width:23px;height:23px}.cover .pfoot{font-size:15px}
.cover .lbl{font-size:14px}
.cover .inset{height:104px}
.cover .ctitle b{font-size:19px}
.cover .ring{width:88px;height:88px}.cover .ring b{font-size:25px}.cover .rname{font-size:14.5px}
/* folded Duo: tab bar shaped and glazed like the iOS Dock (continuous corners, 26 on a 66 bar; concentric selection; Dock glass, darker at night for the OLED) */
.cover{--dk-r:26px;--dk-fill:rgba(255,255,255,.24);--dk-blur:blur(50px);
  --dk-sh:inset 0 1px .5px rgba(255,255,255,.55),inset 0 0 0 1px rgba(255,255,255,.14),inset 0 0 16px rgba(255,255,255,.09),0 0 0 .5px rgba(0,0,0,.18),0 10px 30px rgba(0,0,0,.2);
  --dk-rim:linear-gradient(155deg,rgba(255,255,255,.75),rgba(255,255,255,.14) 38%,rgba(255,255,255,.05) 62%,rgba(255,255,255,.38))}
.cover:not(.day){--dk-fill:rgba(0,0,0,.3)}
/* only the background shows through the tab bar: plain blur, no tint, no saturation, no lens */
/* folded column: no lens refraction and a centred soft shadow, so no crescent under the round buttons */
.cover .stacts .cap::before,.cover .stacts>button::before,.cover .hchips .hc::before{background:var(--g-fill)!important;-webkit-backdrop-filter:blur(16px) saturate(1.9) brightness(1.08)!important;backdrop-filter:blur(16px) saturate(1.9) brightness(1.08)!important;box-shadow:inset 0 0 0 .5px rgba(255,255,255,.7),inset 0 1px 0 rgba(255,255,255,.75),0 4px 14px rgba(0,0,0,.14)!important}
.cover:not(.day) .stacts .cap::before,.cover:not(.day) .stacts>button::before,.cover:not(.day) .hchips .hc::before{box-shadow:inset 0 0 0 .5px rgba(255,255,255,.34),inset 0 1px 0 rgba(255,255,255,.4),0 4px 16px rgba(0,0,0,.45)!important}
/* robot name above the state, like an eyebrow over a large title */
.cover .state .eyebrow{display:block;font-size:13px;line-height:16px;font-weight:600;letter-spacing:.01em;text-transform:none;color:var(--label2);margin:0}
.cover .tabbar{height:66px;padding:5px}
.cover .tabbar,.cover .tabbar::before,.cover .tabbar::after{border-radius:var(--dk-r)!important}
.cover .tabbar::before{background:var(--dk-fill)!important;-webkit-backdrop-filter:var(--dk-blur)!important;backdrop-filter:var(--dk-blur)!important;box-shadow:var(--dk-sh)!important}
.cover .tabbar::after{background:var(--dk-rim)!important}
.cover .tablens,.cover .tablens::before,.cover .tabbar .well{border-radius:calc(var(--dk-r) - 5px)!important}
/* folded Duo: Liquid Glass, clear and bright; OLED: black-based tints at night (no grey), more colour and contrast behind the glass */
@media (prefers-reduced-transparency:no-preference){
.screen:is(.cover,.compact){--g-fill:linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,.07) 55%),linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04));--g-filter:blur(14px) saturate(1.5) brightness(1.18);--r-filter:blur(14px) saturate(1.5) brightness(1.18);
  --g-rim:linear-gradient(135deg,rgba(255,255,255,.8) 0%,rgba(255,255,255,.22) 22%,rgba(255,255,255,.08) 50%,rgba(255,255,255,.22) 78%,rgba(255,255,255,.6) 100%);
  --g-shadow:inset 0 0 14px rgba(255,255,255,.08),0 1px 2px rgba(0,0,0,.2),0 10px 28px -8px rgba(0,0,0,.45);
  --p-fill:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.04) 45%),linear-gradient(rgba(255,255,255,.03),rgba(255,255,255,.03));--p-filter:blur(30px) saturate(1.5) brightness(1.14);
  --fill:rgba(255,255,255,.1);--well-fill:rgba(255,255,255,.1);--fill-on:rgba(255,255,255,.26);--sep:rgba(255,255,255,.16);--txtsh:0 1px 3px rgba(0,0,0,.6);--label2:rgba(255,255,255,.86)}
.screen:is(.cover,.compact).day{--g-fill:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,.18) 55%),linear-gradient(rgba(255,255,255,.14),rgba(255,255,255,.14));--g-filter:blur(14px) saturate(1.9) brightness(1.08);--r-filter:blur(14px) saturate(1.9) brightness(1.08);
  --g-rim:linear-gradient(135deg,rgba(255,255,255,1) 0%,rgba(255,255,255,.45) 22%,rgba(255,255,255,.2) 50%,rgba(255,255,255,.45) 78%,rgba(255,255,255,.9) 100%);
  --g-shadow:inset 0 0 14px rgba(255,255,255,.35),0 1px 2px rgba(50,45,40,.08),0 10px 28px -8px rgba(50,45,40,.2);
  --p-fill:linear-gradient(180deg,rgba(255,255,255,.4),rgba(255,255,255,.1) 45%),linear-gradient(rgba(255,255,255,.2),rgba(255,255,255,.2));--p-filter:blur(30px) saturate(1.9) brightness(1.08);
  --fill:rgba(255,255,255,.4);--well-fill:rgba(255,255,255,.38);--fill-on:#fff;--sep:rgba(30,30,36,.1);--txtsh:none;--label2:rgba(22,24,29,.76)}
.screen:is(.cover,.compact) .room,.screen:is(.cover,.compact) .bg{filter:saturate(1.22) contrast(1.05)}
.screen:is(.cover,.compact):not(.day) .room,.screen:is(.cover,.compact):not(.day) .bg{filter:brightness(.62) contrast(1.25) saturate(1.5)} /* OLED: near-black room, the lit machine and the colours pop */
}
@supports (corner-shape:squircle){.cover .tabbar,.cover .tabbar::before,.cover .tabbar::after,.cover .tablens,.cover .tablens::before,.cover .tabbar .well{corner-shape:superellipse(1.6)}}
`;

const ICON = {
  play: '<path d="M6 3.6c0-.9 1-1.4 1.7-.9l9 6.4c.6.4.6 1.4 0 1.8l-9 6.4c-.7.5-1.7 0-1.7-.9z"/>',
  pause: '<rect x="4.5" y="3.5" width="3.8" height="13" rx="1.3"/><rect x="11.7" y="3.5" width="3.8" height="13" rx="1.3"/>',
  stop: '<rect x="4.5" y="4.5" width="11" height="11" rx="2.4"/>',
  home: '<path d="M9.2 2.3a1.2 1.2 0 0 1 1.6 0l7 6.2c.5.5.2 1.3-.5 1.3H16v6.4c0 .7-.5 1.2-1.2 1.2h-2.9v-4.6H8.1v4.6H5.2c-.7 0-1.2-.5-1.2-1.2V9.8H2.7c-.7 0-1-.8-.5-1.3z"/>',
  drop: '<path d="M10 2.2c.4 0 .7.2.9.5 1.6 2.4 4.6 5.9 4.6 9.1a5.5 5.5 0 0 1-11 0c0-3.2 3-6.7 4.6-9.1.2-.3.5-.5.9-.5z"/>',
  dry: '<path d="M2.5 7.2h10a2.6 2.6 0 1 0-2.6-2.6.9.9 0 0 0 1.8 0 .8.8 0 1 1 .8.8h-10a.9.9 0 0 0 0 1.8zm0 3.7h13.2a2.2 2.2 0 1 1-2.2 2.2.9.9 0 0 1 1.8 0 .4.4 0 1 0 .4-.4H2.5a.9.9 0 0 1 0-1.8zm0 3.7h6.6a.9.9 0 0 1 0 1.8H2.5a.9.9 0 0 1 0-1.8z"/>',
  empty: '<path d="M10 1.8c.5 0 .9.4.9.9v5.4l1.6-1.6a.9.9 0 1 1 1.3 1.3l-3.1 3.1a.9.9 0 0 1-1.3 0L6.3 7.8a.9.9 0 1 1 1.3-1.3l1.5 1.6V2.7c0-.5.4-.9.9-.9zM3.4 10.6h2.2l2.6 2.6c1 1 2.6 1 3.6 0l2.6-2.6h2.2c.6 0 1 .5.9 1.1l-.9 5c-.1.6-.6 1-1.2 1H4.6c-.6 0-1.1-.4-1.2-1l-.9-5c-.1-.6.3-1.1.9-1.1z"/>',
  map: '<path d="M8.2 3.3 2.7 5.4c-.4.2-.7.6-.7 1v13.3c0 .7.7 1.2 1.4.9l4.8-1.9zm1.8 0v15.4l4 1.9V5.2zm5.8 1.9v15.4l5.5-2.1c.4-.2.7-.6.7-1V4.2c0-.7-.7-1.2-1.4-.9z"/>',
  drive: '<path d="M12 1.8a10.2 10.2 0 1 1 0 20.4 10.2 10.2 0 0 1 0-20.4zm0 2.4-3 3.6h6zm0 15.6 3-3.6H9zM4.2 12l3.6 3V9zm15.6 0-3.6-3v6zM12 9.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z" fill-rule="evenodd"/>',
  bolt: '<path d="M13.6 1.9c.5.2.8.7.7 1.2l-1 6.9h6.2c.5 0 .9.3 1.1.7.2.4.1.9-.2 1.3l-9.4 10.2c-.4.4-.9.5-1.4.3-.5-.2-.8-.7-.7-1.2l1-6.9H3.7c-.5 0-.9-.3-1.1-.7-.2-.4-.1-.9.2-1.3l9.4-10.2c.4-.4.9-.5 1.4-.3z"/>',
  heart: '<path d="M12 21.2c-.3 0-.6-.1-.8-.3C5.6 16.2 2 12.9 2 8.6A5.3 5.3 0 0 1 7.3 3.3c1.9 0 3.6 1 4.7 2.5a5.7 5.7 0 0 1 4.7-2.5A5.3 5.3 0 0 1 22 8.6c0 4.3-3.6 7.6-9.2 12.3-.2.2-.5.3-.8.3z"/>',
  spark: '<path d="M10 2.5c.3 0 .5.2.6.5l1.1 3.6a5 5 0 0 0 3.3 3.3l3.6 1.1c.6.2.6 1 0 1.2L15 13.3a5 5 0 0 0-3.3 3.3l-1.1 3.6c-.2.6-1 .6-1.2 0l-1.1-3.6a5 5 0 0 0-3.3-3.3L1.4 12.2c-.6-.2-.6-1 0-1.2L5 9.9a5 5 0 0 0 3.3-3.3L9.4 3c.1-.3.3-.5.6-.5zM18.6 1.2c.2 0 .3.1.4.3l.5 1.6a2 2 0 0 0 1.3 1.3l1.6.5c.4.1.4.6 0 .7l-1.6.5a2 2 0 0 0-1.3 1.3l-.5 1.6c-.1.4-.6.4-.7 0l-.5-1.6a2 2 0 0 0-1.3-1.3l-1.6-.5c-.4-.1-.4-.6 0-.7l1.6-.5a2 2 0 0 0 1.3-1.3l.5-1.6c0-.2.2-.3.3-.3z"/>',
  moon: '<path d="M12.6 2.2A7.8 7.8 0 1 0 17.8 13 6.4 6.4 0 0 1 12.6 2.2z"/>',
  layers: '<path d="M10 2.6 2.8 6.5 10 10.4l7.2-3.9z"/><path d="m3 10 7 3.8 7-3.8M3 13.4l7 3.8 7-3.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  zone: '<path d="M3 6.2V4.6C3 3.7 3.7 3 4.6 3h1.6M13.8 3h1.6c.9 0 1.6.7 1.6 1.6v1.6M17 13.8v1.6c0 .9-.7 1.6-1.6 1.6h-1.6M6.2 17H4.6c-.9 0-1.6-.7-1.6-1.6v-1.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><rect x="7" y="7" width="6" height="6" rx="1.3"/>',
  pin: '<path d="M10 1.6a6.2 6.2 0 0 1 6.2 6.2c0 4.3-4.6 8.6-5.5 9.6a.9.9 0 0 1-1.4 0c-.9-1-5.5-5.3-5.5-9.6A6.2 6.2 0 0 1 10 1.6zm0 3.9a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z" fill-rule="evenodd"/>',
  vol: '<path d="M9.3 3.3c.6-.5 1.5-.1 1.5.7v12c0 .8-.9 1.2-1.5.7L5.6 13.6H3.4c-.8 0-1.4-.6-1.4-1.4V7.8c0-.8.6-1.4 1.4-1.4h2.2z"/><path d="M13.4 6.6a4.6 4.6 0 0 1 0 6.8M15.6 4.4a7.8 7.8 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  clock: '<path d="M10 1.8a8.2 8.2 0 1 1 0 16.4 8.2 8.2 0 0 1 0-16.4zm0 1.8a6.4 6.4 0 1 0 0 12.8 6.4 6.4 0 0 0 0-12.8zm0 1.6c.5 0 .9.4.9.9v3.5l2.4 1.4a.9.9 0 1 1-.9 1.6l-2.8-1.7a.9.9 0 0 1-.5-.8v-4c0-.5.4-.9.9-.9z"/>',
  mute: '<path d="M9.3 3.3c.6-.5 1.5-.1 1.5.7v12c0 .8-.9 1.2-1.5.7L5.6 13.6H3.4c-.8 0-1.4-.6-1.4-1.4V7.8c0-.8.6-1.4 1.4-1.4h2.2z"/><path d="M13.7 7.7l4.1 4.6M17.8 7.7l-4.1 4.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  mic: '<path d="M10 2a2.8 2.8 0 0 1 2.8 2.8v4.6a2.8 2.8 0 0 1-5.6 0V4.8A2.8 2.8 0 0 1 10 2z"/><path d="M5 9.4a5 5 0 0 0 10 0M10 14.6v3.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  bgshot: '<rect x="1.8" y="2.6" width="16.4" height="14.8" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6.4" cy="7.2" r="1.7"/><path d="M3 15l4.4-4.4 2.4 2.1 3.8-4.5L17 13v2.8H3z"/>',
  photo: '<path d="M7.4 3.5h5.2l1.2 1.8h1.9c1 0 1.8.8 1.8 1.8v7.1c0 1-.8 1.8-1.8 1.8H4.3c-1 0-1.8-.8-1.8-1.8V7.1c0-1 .8-1.8 1.8-1.8h1.9zM10 7.6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/>',
  video: '<path d="M2.5 5.5c0-.8.7-1.5 1.5-1.5h8c.8 0 1.5.7 1.5 1.5v9c0 .8-.7 1.5-1.5 1.5H4c-.8 0-1.5-.7-1.5-1.5zm12 2.6 3-2c.5-.3 1 .1 1 .6v6.6c0 .5-.5.9-1 .6l-3-2z"/>',
  chev: '<path d="M7.3 4.3a1 1 0 0 1 1.4 0l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 0 1-1.4-1.4l4.3-4.3-4.3-4.3a1 1 0 0 1 0-1.4z"/>',
  edit: '<path d="M13.6 2.9a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8l-9 9-3.9.9a.6.6 0 0 1-.7-.7l.9-3.9z"/>',
  trash: '<path d="M8 2.5h4a1 1 0 0 1 1 1V4h3.2a.9.9 0 0 1 0 1.8H3.8a.9.9 0 0 1 0-1.8H7v-.5a1 1 0 0 1 1-1zM5 7.2h10l-.7 9.1c-.1.9-.8 1.5-1.7 1.5H7.4c-.9 0-1.6-.6-1.7-1.5z"/>',
  plus: '<path d="M10 3.5c.6 0 1 .4 1 1V9h4.5a1 1 0 0 1 0 2H11v4.5a1 1 0 0 1-2 0V11H4.5a1 1 0 0 1 0-2H9V4.5c0-.6.4-1 1-1z"/>',
  close: '<path d="M5.3 5.3a1 1 0 0 1 1.4 0L10 8.6l3.3-3.3a1 1 0 1 1 1.4 1.4L11.4 10l3.3 3.3a1 1 0 0 1-1.4 1.4L10 11.4l-3.3 3.3a1 1 0 0 1-1.4-1.4L8.6 10 5.3 6.7a1 1 0 0 1 0-1.4z"/>',
};
const svg = (k, vb = 20, st = "") => `<svg class="g" viewBox="0 0 ${vb} ${vb}"${st ? ` style="${st}"` : ""} aria-hidden="true">${ICON[k]}</svg>`;

const MODE_LABEL = { sweeping: "Sweep", mopping: "Mop", sweeping_and_mopping: "Sweep and mop", mopping_after_sweeping: "Mop after sweep" };
const MODE_WORD = { sweeping: "Sweeping", mopping: "Mopping", sweeping_and_mopping: "Sweeping and mopping", mopping_after_sweeping: "Mopping after sweeping" };
const SUCTION = [["quiet", "Quiet"], ["standard", "Standard"], ["strong", "Strong"], ["turbo", "Max"]];
const MATN = { 1: "Wood", 2: "Tile" };
// station containers: state key -> [word, look]; look: ok | low | warn | off | none
const TANKS = {
  clean_water_tank_status: { installed: ["OK", "ok"], low_water: ["Low", "low"], not_installed: ["Missing", "none"] },
  dirty_water_tank_status: { installed: ["OK", "ok"], not_installed_or_full: ["Check", "warn"] },
  dust_bag_status: { installed: ["OK", "ok"], check: ["Check", "warn"], not_installed: ["Missing", "none"] },
  detergent_status: { installed: ["OK", "ok"], low_detergent: ["Low", "low"], disabled: ["Off", "off"] },
  mop_pad: { installed: ["Fitted", "ok"], mop_installed: ["Fitted", "ok"], in_station: ["In station", "ok"], not_installed: ["Not fitted", "off"] },
};
const CARE = [["main_brush", "Main brush", "Main brush"], ["side_brush", "Side brush", "Side brush"], ["filter", "Filter", "Filter"],
  ["sensor_dirty", "Sensors", "Wipe the sensors"], ["wheel_dirty", "Wheel", "Clean the wheel"]];
const BAD = new Set(["unavailable", "unknown", "", undefined, null]);

const nice = (n) => (n ? n.charAt(0) + n.slice(1).toLowerCase() : "");
// mop washing rows on the Care pane: [entity suffix, domain, label]. A row shows only while its entity is available
const WASH = [["self_clean_enabled", "switch", "Wash mops automatically"], ["self_clean_frequency", "select", "How often"],
  ["self_clean_area", "number", "Wash after"], ["self_clean_time", "number", "Wash after"]];
// what the robot recognises: the vendor app's groups and names; 166 and 207 the app does not name [observed: photos, r9419h]
const FOUND_N = { 128: "Base", 129: "Scale", 130: "Thread", 131: "Cable", 132: "Toy", 133: "Shoes", 134: "Socks", 135: "Pet waste", 136: "Bin", 137: "Fabric", 138: "Power strip", 139: "Stain", 142: "Object", 158: "Pet", 163: "Cleaning tool", 166: "Bowl", 169: "Stain", 200: "Blocked area", 201: "Furniture it can get stuck on", 202: "Stain it could not clean", 204: "Furniture leg", 205: "Large particles", 206: "Dried stain", 207: "Pet bed", 209: "Food bowl", 210: "Pet bed", 214: "Stain, cleaned", 215: "Stain, skipped", 216: "Dried stain, cleaned", 217: "Large particles, cleaned", 225: "Hair", 226: "Paper", 228: "Hair, cleaned" };
const MISS_N = { virtual_wall: "Behind a virtual wall", door_or_threshold: "Closed door or threshold", obstacle: "Blocked by an object", low_obstacle: "Blocked by a low object", carpet: "Carpet in the way", too_low: "Too low to get under", step_too_high: "Step too high", threshold_failed: "Could not cross the threshold" };
const foundGroup = (t) => (t === 200 ? "miss" : t === 158 ? "pet" : [166, 207, 209, 210].includes(t) ? "petx" : [135, 139, 169, 202, 205, 206, 214, 215, 216, 217, 225, 228].includes(t) ? "dirt" : "obj");
const foundName = (f) => (f.miss ? `Missed: ${MISS_N[f.miss] || "not reached"}` : FOUND_N[f.type] || "Object");
const FOUND_C = { pet: "#BF5AF2", petx: "#BF5AF2", dirt: "#C77700", obj: "#0A84FF", miss: "#FF453A" };
const PAW = '<circle cx="5" cy="9" r="2"/><circle cx="8.4" cy="5.4" r="2"/><circle cx="12.4" cy="5.6" r="2"/><circle cx="15.4" cy="9.4" r="2"/><path d="M10.2 9.4c2.6 0 5 3 5 5.200 0 1.500-1.200 2.200-2.500 2-1-.1-1.600-.500-2.500-.500s-1.500.400-2.500.500c-1.300.200-2.500-.500-2.500-2 0-2.200 2.400-5.200 5-5.200z"/>';
const FOUND_I = { pet: PAW, petx: '<path d="M3 9h14l-1.600 6.200a1.500 1.500 0 0 1-1.400 1H6a1.500 1.500 0 0 1-1.400-1z"/>', dirt: '<path d="M10 3c2.600 3.300 4.600 5.800 4.600 8.400a4.600 4.600 0 0 1-9.200 0C5.400 8.800 7.400 6.300 10 3z"/>', obj: '<circle cx="10" cy="10" r="3.600"/>', miss: '<path d="M8.700 3.500h2.600l-.4 8h-1.800z"/><circle cx="10" cy="14.800" r="1.500"/>' };
const SUCK_N = ["Quiet", "Standard", "Strong", "Max"], SUCK_C = ["#64D2FF", "#30D158", "#FF9F0A", "#FF375F"];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- cleaning schedules (8.2, docs/EXTRAS.md §3.4-3.8) ----------
// The add-on publishes every entry decoded (sensor.<prefix>_schedules, attribute `schedules`), with names for suction,
// route and cleaning type; its write routes (the rest_commands of docs/ha/mova_schedules.yaml) take numbers. The card
// makes and changes whole-house, rooms and shortcut schedules; the other kinds it only switches and deletes.
const SK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; // 0 = Sunday, as the add-on counts them
const SK_SUCTION = [[0, "Quiet"], [1, "Standard"], [2, "Turbo"], [3, "Max"]];
const SK_ROUTE = [[1, "Standard"], [2, "Intensive"], [3, "Deep"], [4, "Quick"]];
const SK_WATER = [[5, "Low"], [16, "Medium"], [27, "High"]]; // the robot's 1..32 scale, as the add-on's map page
const SK_HOUSE = [[1, "Vacuum"], [2, "Vacuum and mop"], [3, "Mop"], [4, "Mop after vacuum"]];
const SK_ROOM = [[0, "Vacuum"], [1, "Mop"], [2, "Vacuum and mop"], [3, "Mop after vacuum"]];
const SK_PASSES = [[1, "1 pass"], [2, "2 passes"], [3, "3 passes"]];
const SK_NAME = { suction: { Quiet: 0, Standard: 1, Turbo: 2, Max: 3 }, route: { Standard: 1, Intensive: 2, Deep: 3, Quick: 4 },
  house: { vacuum: 1, vacuum_and_mop: 2, mop: 3, mop_after_vacuum: 4 }, room: { vacuum: 0, mop: 1, vacuum_and_mop: 2, mop_after_vacuum: 3 } };
const SK_KIND = { "whole-house": "house", rooms: "rooms", quick: "shortcut" }; // decoded type -> request kind
const SK_SET = ["suction", "water", "times", "clean_type", "route"]; // one room's settings
function skNew() {
  return { id: null, kind: "house", time: "09:00", days: [1, 2, 3, 4, 5], enabled: true,
    house: { suction: 1, route: 1, water: 16, clean_type: 2, times: 1 },
    rooms: [], pick: [], set: { suction: 1, water: 16, times: 1, clean_type: 2, route: 1 }, touched: [], shortcut: null };
}
// a name back to its number; a number the add-on had no name for stays a number
function skNum(names, v) { return typeof v === "number" ? v : Object.prototype.hasOwnProperty.call(names, v) ? names[v] : null; }
// A decoded entry as the card's form, or null when the card does not edit it (its kind, or enable 3: invalid).
// rooms: each room's own settings as read; set: the settings shown, first those of the first room; touched: the
// settings changed in the form, which then apply to every ticked room.
function schedFromEntry(d) {
  const kind = d && d.enable !== 3 ? SK_KIND[d.type] : undefined;
  if (!kind) return null;
  const s = d.settings || {}, f = skNew();
  Object.assign(f, { id: d.id, kind, time: d.time, days: (d.days || []).slice(), enabled: !!d.enabled });
  if (kind === "house") {
    f.house = { suction: skNum(SK_NAME.suction, s.suction), route: skNum(SK_NAME.route, s.route), water: s.water,
      clean_type: skNum(SK_NAME.house, s.clean_type), times: s.times };
  } else if (kind === "rooms") {
    f.rooms = (s.rooms || []).map((r) => ({ room: r.room, suction: skNum(SK_NAME.suction, r.suction), water: r.water, times: r.times,
      clean_type: skNum(SK_NAME.room, r.clean_type), route: skNum(SK_NAME.route, r.route) }));
    f.pick = f.rooms.map((r) => r.room);
    if (f.rooms.length) SK_SET.forEach((k) => { f.set[k] = f.rooms[0][k]; });
  } else {
    f.shortcut = s.command_id;
  }
  return f;
}
// The body of POST /api/extras/schedule (EXTRAS §3.6); id only when an entry is replaced.
function schedBody(f) {
  const body = { time: f.time, days: f.days.slice().sort((a, b) => a - b), enabled: !!f.enabled, kind: f.kind };
  if (f.id != null) body.id = f.id;
  if (f.kind === "house") ["suction", "route", "water", "clean_type", "times"].forEach((k) => { body[k] = f.house[k]; });
  else if (f.kind === "rooms") body.rooms = f.pick.map((id) => {
    const old = f.rooms.find((r) => r.room === id), r = { room: id };
    SK_SET.forEach((k) => { r[k] = old && !f.touched.includes(k) ? old[k] : f.set[k]; });
    return r;
  });
  else body.shortcut = f.shortcut;
  return body;
}
function skDays(days) {
  const d = (days || []).slice().sort((a, b) => a - b).join();
  return !d ? "Once" : d === "0,1,2,3,4,5,6" ? "Every day" : d === "1,2,3,4,5" ? "Weekdays" : d === "0,6" ? "Weekends" : days.slice().sort((a, b) => a - b).map((i) => SK_DAYS[i]).join(" ");
}
const skLabel = (opts, v) => (opts.find(([n]) => n === v) || [v, typeof v === "number" ? `Level ${v}` : String(v ?? "?")])[1];
// [title, detail] of a decoded entry; room(id) and shortcut(id) give names
function schedLine(d, room, shortcut) {
  if (!d || d.type === "unknown" || !d.time) return ["Schedule", "The add-on cannot read this one"];
  const s = d.settings || {}, title = `${d.time} · ${skDays(d.days)}`;
  switch (d.type) {
    case "whole-house": return [title, `Whole house · ${s.suction} · ${String(s.clean_type).replace(/_/g, " ")}`];
    case "rooms": return [title, (s.rooms || []).map((r) => room(r.room)).join(", ")];
    case "quick": return [title, `Shortcut · ${shortcut(s.command_id)}`];
    case "zones": return [title, `${(s.zones || []).length} zone${(s.zones || []).length === 1 ? "" : "s"}`];
    case "cleangenius": return [title, `CleanGenius${(s.rooms || []).length ? " · " + s.rooms.map(room).join(", ") : ""}`];
    default: return [title, String(d.type)];
  }
}

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let NOISE = null;
function noiseCanvas() {
  if (NOISE) return NOISE;
  const n = document.createElement("canvas"); n.width = n.height = 160; const c = n.getContext("2d"); const id = c.createImageData(160, 160); const r = rng(7);
  for (let i = 0; i < id.data.length; i += 4) { const v = 110 + r() * 90 | 0; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  c.putImageData(id, 0, 0); return (NOISE = n);
}
function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
// canvas blur without ctx.filter (Safari 16): shrink, then draw back up with smoothing
function blurred(src, px) {
  const k = Math.max(1, px * 1.6), w = Math.max(1, Math.round(src.width / k)), h = Math.max(1, Math.round(src.height / k));
  const s = document.createElement("canvas"); s.width = w; s.height = h; const sc = s.getContext("2d"); sc.imageSmoothingQuality = "high"; sc.drawImage(src, 0, 0, w, h);
  const o = document.createElement("canvas"); o.width = src.width; o.height = src.height; const oc = o.getContext("2d"); oc.imageSmoothingQuality = "high"; oc.drawImage(s, 0, 0, o.width, o.height);
  return o;
}
function lensMap(band) {
  const s = 128, c = document.createElement("canvas"); c.width = c.height = s; const x = c.getContext("2d"); const d = x.createImageData(s, s); const b = band * s;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const dl = i / b, dr = (s - 1 - i) / b, dt = j / b, db = (s - 1 - j) / b; let r = .5, g = .5;
    if (dl < 1) r += .5 * (1 - dl) * (1 - dl); else if (dr < 1) r -= .5 * (1 - dr) * (1 - dr);
    if (dt < 1) g += .5 * (1 - dt) * (1 - dt); else if (db < 1) g -= .5 * (1 - db) * (1 - db);
    const k = (j * s + i) * 4; d.data[k] = r * 255; d.data[k + 1] = g * 255; d.data[k + 2] = 128; d.data[k + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c.toDataURL();
}
function lensPx(w, h, r, band) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); const d = x.createImageData(w, h);
  const hw = w / 2, hh = h / 2; r = Math.min(r, hw, hh);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const px = i + .5 - hw, py = j + .5 - hh, qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r); let sd, nx, ny;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; sd = l - r; nx = Math.sign(px) * qx / l; ny = Math.sign(py) * qy / l; }
    else if (qx > qy) { sd = qx - r; nx = Math.sign(px); ny = 0; } else { sd = qy - r; nx = 0; ny = Math.sign(py); }
    const dist = -sd; let m = 0; if (dist < band) { const t = 1 - Math.max(0, dist) / band; m = t * t; }
    const k = (j * w + i) * 4; d.data[k] = (.5 - .5 * nx * m) * 255; d.data[k + 1] = (.5 - .5 * ny * m) * 255; d.data[k + 2] = 128; d.data[k + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c.toDataURL();
}
function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ---------- the house model, built once from config.plan ----------
function buildModel(cfg) {
  const p = cfg.plan;
  if (!p || !Array.isArray(p.rooms) || !p.rooms.length) return null;
  const names = cfg.room_names || {}, lp = cfg.label_points || {}, hide = new Set((cfg.hide_furniture || []).map(Number));
  const rooms = p.rooms.filter((r) => Array.isArray(r.poly) && r.poly.length > 2).map((r) => {
    const poly = r.poly.map((v) => [+v[0], +v[1]]);
    const walls = r.poly.map((v, i) => { const n = r.poly[(i + 1) % r.poly.length]; return [+v[0], +v[1], +n[0], +n[1], +(v[2] || 0)]; });
    const lab = lp[r.id] || lp[String(r.id)] || r.label || [poly.reduce((a, v) => a + v[0], 0) / poly.length, poly.reduce((a, v) => a + v[1], 0) / poly.length];
    return { id: +r.id, name: names[r.id] || names[String(r.id)] || nice(r.name || `Room ${r.id}`), type: r.type, mat: r.material, dir: r.direction, poly, walls, lx: +lab[0], ly: +lab[1] };
  });
  if (!rooms.length) return null;
  const box = (f) => ({ ...f, x0: f.x - f.w / 2, x1: f.x + f.w / 2, y0: f.y - f.h / 2, y1: f.y + f.h / 2 });
  const furniture = (p.furniture || []).filter((f) => !hide.has(+f.id)).map(box)
    .concat((cfg.fixtures || []).map((f) => box({ ...f, type: f.kind === "double_vanity" ? "vanity" : f.kind, name: f.kind })));
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  rooms.forEach((r) => r.poly.forEach(([x, y]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }));
  const quads = (l) => (Array.isArray(l) ? l : []).filter((q) => Array.isArray(q) && q.length >= 4 && q.slice(0, 4).every((v) => Number.isFinite(+v))).map((q) => q.slice(0, 4).map(Number));
  const cells = (b) => (b && Array.isArray(b.runs) && [b.grid, b.left, b.top].every((v) => Number.isFinite(+v))
    ? { g: +b.grid, l: +b.left, t: +b.top, runs: b.runs.filter((r) => Array.isArray(r) && r.slice(0, 3).length === 3 && r.slice(0, 3).every((v) => Number.isFinite(+v))).map((r) => r.slice(0, 3).map(Number)) } : null);
  return { uid: (buildModel.n = (buildModel.n || 0) + 1), map_id: p.map_id, rooms, doors: p.doors || [], furniture, charger: p.charger || null, minX, maxX, minY, maxY, HW: maxX - minX, HH: maxY - minY,
    noGo: quads(p.no_go), noMop: quads(p.no_mop), vwalls: quads(p.virtual_walls), blocked: cells(p.blocked), carpet: cells(p.carpet), rugs: quads(p.rugs) };
}

// The plan of a map the card fetched itself (GET /api/map): what card/export_plan.py makes of it. null without walls or outline.
function planOf(b) {
  const fp = b && b.map && (b.outline || b.floor_plan); if (!fp || !Array.isArray(fp.rooms)) return null;
  const type = (raw) => (Array.isArray(raw) ? raw[0] : raw && raw.type) || 0;
  const polys = new Map(fp.rooms.map((r) => [r.id, r.walls.filter((w) => w.x0 !== w.x1 || w.y0 !== w.y1).map((w) => [w.x0, w.y0, type(w.raw)])]));
  const rooms = (b.rooms || []).filter((r) => !r.hidden && polys.has(r.id)).map((r) => ({ id: r.id, name: r.name, type: r.type, material: r.material, direction: r.direction, poly: polys.get(r.id), label: [r.x, r.y] }));
  if (polys.has(0)) rooms.unshift({ id: 0, name: rooms.length ? "New floor" : "No rooms yet", poly: polys.get(0) }); // floor that is in no room yet
  return { map_id: b.map_id, rooms, doors: (fp.doors || []).map((d) => [d.x0, d.y0, d.x1, d.y1]), furniture: (b.furniture || []).filter((f) => !f.hidden), charger: b.charger,
    no_go: b.no_go, no_mop: b.no_mop, virtual_walls: b.walls, rugs: [...(b.carpets || []).map((c) => c.box).filter(Boolean), ...(b.carpets_found || [])], blocked: b.blocked, carpet: b.carpet };
}

// ---------- plan drawing (the mockup's lit model), parametrized by the model ----------
function wood(c, R, x0, y0, x1, y1, dir, K, D) {
  c.save();
  if (dir != 90) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; c.translate(cx, cy); c.rotate(Math.PI / 2); c.translate(-cx, -cy); const w = x1 - x0, h = y1 - y0;[x0, x1, y0, y1] = [cx - h / 2, cx + h / 2, cy - w / 2, cy + w / 2]; }
  const pw = 190 * K;
  for (let x = x0 - pw * R(); x < x1; x += pw) {
    let y = y0 - R() * 1800 * K;
    while (y < y1) {
      const L = (1000 + R() * 1400) * K;
      const h = 30 + R() * 6, s = 30 + R() * 10, l = 60 + R() * 12;
      const g = c.createLinearGradient(x, 0, x + pw, 0);
      g.addColorStop(0, `hsl(${h},${s}%,${l - 4}%)`); g.addColorStop(.35, `hsl(${h},${s}%,${l + 2}%)`); g.addColorStop(.7, `hsl(${h + 1},${s - 2}%,${l}%)`); g.addColorStop(1, `hsl(${h},${s}%,${l - 3}%)`);
      c.fillStyle = g; c.fillRect(x, y, pw, L);
      const n = 14 + R() * 10 | 0;
      for (let i = 0; i < n; i++) {
        const gx = x + R() * pw, amp = (.2 + R() * .9) * D, fr = .015 + R() * .04, ph = R() * 6, dark = R() < .25;
        c.strokeStyle = `hsla(${h - 6},${dark ? 50 : 40}%,${dark ? 26 : 34 + R() * 14}%,${dark ? .18 + R() * .14 : .05 + R() * .1})`; c.lineWidth = (dark ? .5 : .25 + R() * .4) * D;
        c.beginPath(); for (let t = 0; t <= L; t += 2.5 * D) { const xx = gx + Math.sin(t * fr / D + ph) * amp + Math.sin(t * fr * 3.1 / D) * amp * .25; t ? c.lineTo(xx, y + t) : c.moveTo(xx, y + t); } c.stroke();
      }
      if (R() < .14) { const kx = x + pw * (.25 + R() * .5), ky = y + L * (.2 + R() * .6); const kg = c.createRadialGradient(kx, ky, 0, kx, ky, 2.6 * D); kg.addColorStop(0, `hsla(${h - 8},50%,24%,.55)`); kg.addColorStop(1, "transparent"); c.fillStyle = kg; c.beginPath(); c.ellipse(kx, ky, 1.5 * D, 3.2 * D, 0, 0, 7); c.fill(); }
      c.fillStyle = "rgba(70,45,25,.42)"; c.fillRect(x, y, pw, .55 * D);
      c.fillStyle = "rgba(255,240,220,.18)"; c.fillRect(x, y + .55 * D, pw, .4 * D);
      y += L;
    }
    c.fillStyle = "rgba(60,38,20,.45)"; c.fillRect(x, y0, .55 * D, y1 - y0);
    c.fillStyle = "rgba(255,240,220,.22)"; c.fillRect(x + .55 * D, y0, .45 * D, y1 - y0);
  }
  c.restore();
}
function tiles(c, R, r, x0, y0, x1, y1, K, D, X, Y) {
  const bath = r.type == 6, ts = (bath ? 300 : 600) * K;
  const ox = X(Math.min(...r.poly.map((p) => p[0]))), oy = Y(Math.max(...r.poly.map((p) => p[1])));
  const base = bath ? [205, 8, 84] : [38, 12, 86];
  c.fillStyle = bath ? "#b9bcc0" : "#c9c3b9"; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const gw = Math.max(.9 * D, 5 * K);
  for (let x = ox - ts * Math.ceil((ox - x0) / ts); x < x1; x += ts) for (let y = oy - ts * Math.ceil((oy - y0) / ts); y < y1; y += ts) {
    const l = base[2] + (R() - .5) * 4;
    const g = c.createLinearGradient(x, y, x + ts, y + ts);
    g.addColorStop(0, `hsl(${base[0]},${base[1]}%,${l + 2.5}%)`); g.addColorStop(1, `hsl(${base[0]},${base[1]}%,${l - 2}%)`);
    c.fillStyle = g; c.fillRect(x + gw / 2, y + gw / 2, ts - gw, ts - gw);
    if (!bath && R() < .7) { c.strokeStyle = `rgba(150,140,128,${.08 + R() * .1})`; c.lineWidth = .6 * D; c.beginPath(); let vx = x + R() * ts, vy = y + gw; c.moveTo(vx, vy); for (let k = 0; k < 5; k++) { vx += (R() - .5) * ts * .4; vy += ts / 5; c.lineTo(Math.min(x + ts - gw, Math.max(x + gw, vx)), Math.min(y + ts - gw, vy)); } c.stroke(); }
    c.fillStyle = "rgba(255,255,255,.45)"; c.fillRect(x + gw / 2, y + gw / 2, ts - gw, .6 * D); c.fillRect(x + gw / 2, y + gw / 2, .6 * D, ts - gw);
    c.fillStyle = "rgba(0,0,0,.07)"; c.fillRect(x + gw / 2, y + ts - gw / 2 - .6 * D, ts - gw, .6 * D); c.fillRect(x + ts - gw / 2 - .6 * D, y + gw / 2, .6 * D, ts - gw);
  }
  const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(.25, "rgba(255,255,255,0)"); g.addColorStop(.4, "rgba(255,255,255,.18)"); g.addColorStop(.55, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function furniture(c, f, X, Y, K, D, noisePat) {
  const cx = (X(f.x0) + X(f.x1)) / 2, cy = (Y(f.y0) + Y(f.y1)) / 2;
  const sw = Math.abs(X(f.x1) - X(f.x0)), sh = Math.abs(Y(f.y1) - Y(f.y0));
  const rot = { 0: 0, 90: Math.PI / 2, 180: Math.PI, 270: -Math.PI / 2 }[f.angle] || 0;
  const vertBack = f.angle == 90 || f.angle == 270;
  const L = vertBack ? sh : sw, Dp = vertBack ? sw : sh;
  c.save(); c.translate(cx, cy); c.rotate(rot);
  const x = -L / 2, y = -Dp / 2;
  const shadow = (blur, ox, oy, a) => { c.shadowColor = `rgba(30,24,18,${a})`; c.shadowBlur = blur * D; c.shadowOffsetX = ox * D; c.shadowOffsetY = oy * D; };
  const noshadow = () => { c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetX = c.shadowOffsetY = 0; };
  const fab = (col, a = .35) => { c.save(); c.clip(); c.globalCompositeOperation = "soft-light"; c.globalAlpha = a; c.fillStyle = noisePat; c.fillRect(x - 5, y - 5, L + 10, Dp + 10); c.restore(); };
  const t = f.type;
  if (t == 5 || t == 3) {
    const leather = t == 3;
    const base = leather ? "#9c7150" : "#aaa294", dark = leather ? "#7e573a" : "#8f877a", lite = leather ? "#c49a74" : "#c8c1b4";
    shadow(14, 4, 7, .38); rr(c, x, y, L, Dp, Dp * .12); c.fillStyle = base; c.fill(); noshadow();
    shadow(3, 1, 2, .35); rr(c, x, y, L, Dp, Dp * .12); c.fill(); noshadow(); fab(base);
    const arm = L * (t == 3 ? .17 : .075), back = Dp * .24;
    let g = c.createLinearGradient(0, y, 0, y + back); g.addColorStop(0, dark); g.addColorStop(.6, lite); g.addColorStop(1, base);
    rr(c, x + 1, y + 1, L - 2, back, back * .45); c.fillStyle = g; c.fill();
    [x, x + L - arm].forEach((ax) => { const ga = c.createLinearGradient(ax, 0, ax + arm, 0); ga.addColorStop(0, dark); ga.addColorStop(.5, lite); ga.addColorStop(1, dark); rr(c, ax + .5, y + back * .4, arm - 1, Dp - back * .4 - .5, arm * .45); c.fillStyle = ga; c.fill(); });
    const n = t == 3 ? 1 : 3, cw = (L - 2 * arm - 2) / n;
    for (let i = 0; i < n; i++) {
      const qx = x + arm + 1 + i * cw, qy = y + back + .5, qh = Dp - back - 2;
      shadow(3, .8, 1.5, .3); rr(c, qx + .6, qy, cw - 1.2, qh, Math.min(cw, qh) * .16);
      const gc = c.createRadialGradient(qx + cw * .4, qy + qh * .35, 1, qx + cw / 2, qy + qh / 2, Math.max(0, Math.max(cw, qh) * .7)); gc.addColorStop(0, lite); gc.addColorStop(1, base); c.fillStyle = gc; c.fill(); noshadow();
      rr(c, qx + .6, qy, cw - 1.2, qh, Math.min(cw, qh) * .16); fab(base, .25);
      if (leather) { c.strokeStyle = "rgba(255,230,200,.25)"; c.lineWidth = .6 * D; c.beginPath(); c.moveTo(qx + cw * .25, qy + qh * .3); c.quadraticCurveTo(qx + cw * .5, qy + qh * .22, qx + cw * .75, qy + qh * .3); c.stroke(); }
    }
  } else if (t == 2) {
    shadow(16, 5, 8, .36); rr(c, x, y, L, Dp, 3 * D); c.fillStyle = "#6f5038"; c.fill(); noshadow();
    let g = c.createLinearGradient(0, y, 0, y + Dp * .07); g.addColorStop(0, "#5a3f2b"); g.addColorStop(1, "#8a6a4e"); c.fillStyle = g; rr(c, x, y, L, Dp * .07, 2 * D); c.fill();
    const mx = x + L * .03, my = y + Dp * .075, mw = L * .94, mh = Dp * .9;
    shadow(3, .6, 1.2, .25); rr(c, mx, my, mw, mh, 4 * D); c.fillStyle = "#f3f1ec"; c.fill(); noshadow();
    const pw = mw * .44, ph = Dp * .15;
    [mx + mw * .04, mx + mw * .52].forEach((px) => { shadow(4, .8, 1.6, .25); rr(c, px, my + Dp * .03, pw, ph, ph * .4); const gp = c.createRadialGradient(px + pw * .45, my + Dp * .03 + ph * .4, 1, px + pw / 2, my + Dp * .03 + ph / 2, pw * .6); gp.addColorStop(0, "#ffffff"); gp.addColorStop(1, "#dcd8d0"); c.fillStyle = gp; c.fill(); noshadow(); });
    const dy = my + Dp * .24, dh = mh - Dp * .17;
    shadow(5, 1, 2, .22); rr(c, mx - 1 * D, dy, mw + 2 * D, dh, 4 * D);
    const gd = c.createLinearGradient(mx, 0, mx + mw, 0); gd.addColorStop(0, "#e4e0d8"); gd.addColorStop(.18, "#f8f6f2"); gd.addColorStop(.5, "#eeebe5"); gd.addColorStop(.78, "#faf8f4"); gd.addColorStop(1, "#dedad1");
    c.fillStyle = gd; c.fill(); noshadow();
    c.fillStyle = "rgba(255,255,255,.8)"; c.fillRect(mx, dy, mw, 1.2 * D);
    c.fillStyle = "rgba(0,0,0,.06)"; c.fillRect(mx, dy + Dp * .07, mw, .8 * D);
    const tc = ["#7f8d78", "#96a38e"];
    const ty = dy + dh * .74; const gt = c.createLinearGradient(0, ty, 0, ty + dh * .18); gt.addColorStop(0, tc[1]); gt.addColorStop(1, tc[0]);
    shadow(3, .6, 1.2, .25); c.fillStyle = gt; rr(c, mx - 1.5 * D, ty, mw + 3 * D, dh * .18, 2 * D); c.fill(); noshadow();
    rr(c, mx - 1.5 * D, ty, mw + 3 * D, dh * .18, 2 * D); fab(tc[0], .5);
  } else if (t == 18) {
    shadow(10, 3, 5, .38); rr(c, x, y, L, Dp, 2 * D); c.fillStyle = "#5e412d"; c.fill(); noshadow();
    c.save(); rr(c, x, y, L, Dp, 2 * D); c.clip(); const R = rng(18);
    for (let i = 0; i < 14; i++) { c.strokeStyle = `rgba(${R() < .5 ? "40,24,12" : "150,110,75"},${.15 + R() * .2})`; c.lineWidth = (.4 + R() * .7) * D; const yy = y + R() * Dp; c.beginPath(); c.moveTo(x, yy); for (let t2 = 0; t2 <= L; t2 += 4 * D) c.lineTo(x + t2, yy + Math.sin(t2 * .05 + i) * .8 * D); c.stroke(); }
    const gl = c.createLinearGradient(0, y, 0, y + Dp); gl.addColorStop(0, "rgba(255,255,255,.18)"); gl.addColorStop(1, "rgba(0,0,0,.15)"); c.fillStyle = gl; c.fillRect(x, y, L, Dp); c.restore();
    const tw = L * .86, tx = -tw / 2, tyy = y + Dp * .18, th = Math.max(Dp * .11, 1.6 * D);
    c.fillStyle = "#2b2b2e"; rr(c, -L * .12, tyy + th, L * .24, Dp * .28, 1 * D); c.fill();
    shadow(4, 1.5, 2.5, .5); c.fillStyle = "#0d0d10"; rr(c, tx, tyy, tw, th, .8 * D); c.fill(); noshadow();
    c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(tx + 1, tyy, tw - 2, .5 * D);
  } else if (t == 9) {
    const tk = Dp * .36;
    shadow(6, 1.5, 3, .3); rr(c, x + L * .05, y, L * .9, tk, 2 * D); let g = c.createLinearGradient(0, y, 0, y + tk); g.addColorStop(0, "#e7e7e4"); g.addColorStop(1, "#ffffff"); c.fillStyle = g; c.fill();
    c.beginPath(); c.ellipse(0, y + tk + (Dp - tk) * .5, L * .38, (Dp - tk) * .55, 0, 0, 7); const gb = c.createRadialGradient(-L * .1, y + tk + (Dp - tk) * .35, 1, 0, y + tk + (Dp - tk) * .5, L * .45); gb.addColorStop(0, "#ffffff"); gb.addColorStop(1, "#dcdcd8"); c.fillStyle = gb; c.fill(); noshadow();
    c.beginPath(); c.ellipse(0, y + tk + (Dp - tk) * .55, L * .24, (Dp - tk) * .36, 0, 0, 7); c.fillStyle = "rgba(150,165,175,.45)"; c.fill();
  } else if (t == "shower") {
    shadow(5, 1.2, 2, .3); rr(c, x, y, L, Dp, 2 * D); let g = c.createLinearGradient(x, y, x + L, y + Dp); g.addColorStop(0, "#e4e5e3"); g.addColorStop(1, "#c4c7c6"); c.fillStyle = g; c.fill(); noshadow();
    rr(c, x, y, L, Dp, 2 * D); c.strokeStyle = "rgba(70,78,84,.55)"; c.lineWidth = .9 * D; c.stroke();
    const ix = x + L * .06, iy = y + Dp * .07, iw = L * .88, ih = Dp * .86, cx2 = ix + iw * .55, cy2 = iy + ih * .55;
    rr(c, ix, iy, iw, ih, 1.5 * D); g = c.createRadialGradient(cx2, cy2, 0, cx2, cy2, Math.max(iw, ih) * .7); g.addColorStop(0, "#a9b0b3"); g.addColorStop(1, "#c9cfd1"); c.fillStyle = g; c.fill();
    c.fillStyle = "rgba(0,0,0,.28)"; c.fillRect(ix, iy, iw, 1 * D); c.fillRect(ix, iy, 1 * D, ih);
    c.fillStyle = "rgba(255,255,255,.9)"; c.fillRect(ix, iy + ih - .8 * D, iw, .8 * D); c.fillRect(ix + iw - .8 * D, iy, .8 * D, ih);
    c.strokeStyle = "rgba(80,90,96,.3)"; c.lineWidth = .6 * D;[[ix, iy], [ix + iw, iy], [ix, iy + ih], [ix + iw, iy + ih]].forEach(([a, b]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(cx2, cy2); c.stroke(); });
    const dr = Math.max(3 * D, L * .09);
    c.beginPath(); c.arc(cx2, cy2, dr + .9 * D, 0, 7); c.fillStyle = "rgba(50,56,62,.55)"; c.fill();
    g = c.createLinearGradient(cx2 - dr, cy2 - dr, cx2 + dr, cy2 + dr); g.addColorStop(0, "#ffffff"); g.addColorStop(.5, "#9aa1a8"); g.addColorStop(1, "#e4e7ea");
    c.beginPath(); c.arc(cx2, cy2, dr, 0, 7); c.fillStyle = g; c.fill(); c.strokeStyle = "rgba(40,46,52,.75)"; c.lineWidth = .6 * D;
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(cx2 - dr * .55, cy2 + i * dr * .4); c.lineTo(cx2 + dr * .55, cy2 + i * dr * .4); c.stroke(); }
    const R2 = rng(61); c.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(ix + R2() * iw, iy + R2() * ih, (.35 + R2() * .5) * D, 0, 7); c.fill(); }
    const hx = ix + iw * .16, hy = iy + ih * .42, hr = Math.max(3 * D, L * .12);
    shadow(3, .8, 1.4, .4); c.beginPath(); c.arc(hx, hy, hr, 0, 7); g = c.createRadialGradient(hx - hr * .4, hy - hr * .4, 0, hx, hy, hr); g.addColorStop(0, "#ffffff"); g.addColorStop(.6, "#bfc5ca"); g.addColorStop(1, "#6f777e"); c.fillStyle = g; c.fill(); noshadow();
    c.fillStyle = "rgba(60,68,76,.6)"; for (let a = 0; a < 6.28; a += .9) { c.beginPath(); c.arc(hx + Math.cos(a) * hr * .5, hy + Math.sin(a) * hr * .5, .4 * D, 0, 7); c.fill(); }
    c.strokeStyle = "#868e95"; c.lineWidth = Math.max(1 * D, L * .022); c.beginPath(); c.moveTo(x, hy); c.lineTo(hx - hr, hy); c.stroke();
    const gx = x + L - 1.8 * D, gy0 = y + Dp * .30, gy1 = y + Dp;
    shadow(4, 1.5, 1.5, .3); c.fillStyle = "rgba(120,190,225,.8)"; c.fillRect(gx - 1.8 * D, gy0, 3.6 * D, gy1 - gy0); noshadow();
    c.fillStyle = "rgba(255,255,255,.95)"; c.fillRect(gx - 1.8 * D, gy0, .8 * D, gy1 - gy0);
    c.fillStyle = "rgba(40,90,120,.6)"; c.fillRect(gx + 1.2 * D, gy0, .6 * D, gy1 - gy0);
    c.fillStyle = "#6f777e"; c.fillRect(gx - 2.1 * D, gy0, 4.2 * D, 1.6 * D);
  } else if (t == "vanity") {
    shadow(10, 3, 5, .36); rr(c, x, y, L, Dp, 1.5 * D); c.fillStyle = "#7a5638"; c.fill(); noshadow();
    rr(c, x, y, L, Dp * .92, 1.5 * D); let g = c.createLinearGradient(x, y, x + L, y + Dp); g.addColorStop(0, "#fbfaf7"); g.addColorStop(1, "#e2dfd8"); c.fillStyle = g; c.fill();
    rr(c, x, y, L, Dp * .92, 1.5 * D); c.strokeStyle = "rgba(90,80,70,.45)"; c.lineWidth = .8 * D; c.stroke();
    c.fillStyle = "rgba(255,255,255,.95)"; c.fillRect(x, y + Dp * .92 - .9 * D, L, .9 * D);
    [-.25, .25].forEach((o) => {
      const bx = o * L, by = y + Dp * .56, rx = L * .18, ry = Dp * .32;
      c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0, 7); g = c.createLinearGradient(0, by - ry, 0, by + ry); g.addColorStop(0, "#b9bec2"); g.addColorStop(1, "#ffffff"); c.fillStyle = g; c.fill();
      c.strokeStyle = "rgba(70,80,90,.6)"; c.lineWidth = .8 * D; c.stroke();
      c.beginPath(); c.ellipse(bx, by + ry * .08, rx * .8, ry * .76, 0, 0, 7); g = c.createRadialGradient(bx, by + ry * .3, 0, bx, by, rx); g.addColorStop(0, "#e6e9eb"); g.addColorStop(.6, "#c9ced2"); g.addColorStop(1, "#959ca2"); c.fillStyle = g; c.fill();
      c.beginPath(); c.arc(bx, by + ry * .2, Math.max(1.3 * D, rx * .11), 0, 7); c.fillStyle = "#5d656c"; c.fill();
      const tx = bx, ty = y + Dp * .13, tr = Math.max(2.2 * D, L * .03);
      c.strokeStyle = "#7b838b"; c.lineWidth = Math.max(1.6 * D, L * .02); c.lineCap = "round"; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx, by - ry * .5); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = .5 * D; c.beginPath(); c.moveTo(tx - .5 * D, ty); c.lineTo(tx - .5 * D, by - ry * .5); c.stroke();
      shadow(2, .5, 1, .4); c.beginPath(); c.arc(tx, ty, tr, 0, 7); g = c.createRadialGradient(tx - tr * .4, ty - tr * .4, 0, tx, ty, tr); g.addColorStop(0, "#fff"); g.addColorStop(1, "#6b737b"); c.fillStyle = g; c.fill(); noshadow();
      c.strokeStyle = "#868e95"; c.lineWidth = Math.max(1.1 * D, L * .012);[-1, 1].forEach((sd) => { c.beginPath(); c.moveTo(tx + sd * tr * 1.6, ty); c.lineTo(tx + sd * tr * 2.8, ty); c.stroke(); });
    });
  } else {
    shadow(6, 2, 3, .3); rr(c, x, y, L, Dp, 3 * D); c.fillStyle = "#cfc8bc"; c.fill(); noshadow(); // furniture type the card has no drawing for
  }
  c.restore();
}
// the station and (when docked) the robot, at the charger pose. Local frame: robot at 0,0 facing +x, station behind it
function dockArt(c, M, X, Y, K, D, robotIn) {
  const ch = M.charger; if (!ch || ch.x == null) return;
  c.save(); c.translate(X(ch.x), Y(ch.y));
  c.rotate(-(ch.a || 0) * Math.PI / 180); // house space has y flipped: a world angle turns the other way
  const sx = -200 * K, sy = -230 * K, sw = 440 * K, sh = 460 * K;
  c.shadowColor = "rgba(30,30,40,.35)"; c.shadowBlur = 8 * D; c.shadowOffsetX = 2 * D; c.shadowOffsetY = 4 * D;
  rr(c, sx, sy, sw, sh, 60 * K); let g = c.createLinearGradient(sx, sy, sx + sw, sy + sh); g.addColorStop(0, "#fbfbfa"); g.addColorStop(1, "#dcdcd9"); c.fillStyle = g; c.fill();
  c.shadowBlur = 12 * D; c.shadowOffsetX = 4 * D; c.shadowOffsetY = 5 * D; c.shadowColor = "rgba(30,30,40,.38)";
  rr(c, sx, sy, 190 * K, sh, 40 * K); g = c.createLinearGradient(sx, 0, sx + 190 * K, 0); g.addColorStop(0, "#e9e8e5"); g.addColorStop(.6, "#ffffff"); g.addColorStop(1, "#efeeea"); c.fillStyle = g; c.fill();
  c.shadowColor = "transparent";
  g = c.createLinearGradient(sx, 0, sx + 190 * K, 0); g.addColorStop(0, "#bfa680"); g.addColorStop(.5, "#e8d8bb"); g.addColorStop(1, "#b59c75"); c.fillStyle = g; rr(c, sx + 40 * K, sy + 60 * K, 110 * K, sh - 120 * K, 20 * K); c.fill();
  if (robotIn) {
    const rx = 60 * K, ry = 0, R = 175 * K;
    const gl = c.createRadialGradient(rx, ry, R * .8, rx, ry, R * 2.4); gl.addColorStop(0, "rgba(120,230,160,.35)"); gl.addColorStop(1, "rgba(120,230,160,0)");
    c.fillStyle = gl; c.beginPath(); c.arc(rx, ry, R * 2.4, 0, 7); c.fill();
    c.shadowColor = "rgba(20,24,32,.45)"; c.shadowBlur = 6 * D; c.shadowOffsetX = 1.6 * D; c.shadowOffsetY = 3 * D;
    c.beginPath(); c.arc(rx, ry, R, 0, 7); g = c.createRadialGradient(rx - R * .35, ry - R * .4, R * .1, rx, ry, R); g.addColorStop(0, "#ffffff"); g.addColorStop(.75, "#f1f0ec"); g.addColorStop(1, "#cfcdc7"); c.fillStyle = g; c.fill();
    c.shadowColor = "transparent";
    c.lineWidth = Math.max(1 * D, 16 * K); g = c.createLinearGradient(rx - R, ry - R, rx + R, ry + R); g.addColorStop(0, "#e9d7b6"); g.addColorStop(1, "#a88c63"); c.strokeStyle = g;
    c.beginPath(); c.arc(rx, ry, R * .9, Math.PI * .6, Math.PI * 1.4); c.stroke();
    const lx = rx - R * .12, lr = R * .3;
    c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = 2 * D; c.shadowOffsetX = .6 * D; c.shadowOffsetY = 1 * D;
    c.beginPath(); c.arc(lx, ry, lr, 0, 7); g = c.createLinearGradient(lx - lr, ry - lr, lx + lr, ry + lr); g.addColorStop(0, "#f1e3c8"); g.addColorStop(1, "#a78a60"); c.fillStyle = g; c.fill(); c.shadowColor = "transparent";
    c.beginPath(); c.arc(lx, ry, lr * .72, 0, 7); g = c.createRadialGradient(lx - lr * .3, ry - lr * .3, 0, lx, ry, lr * .72); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#d9d9d6"); c.fillStyle = g; c.fill();
    c.strokeStyle = "rgba(30,30,34,.8)"; c.lineWidth = Math.max(.8 * D, 14 * K); c.beginPath(); c.arc(rx, ry, R * .94, -Math.PI * .22, Math.PI * .22); c.stroke();
    c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.ellipse(rx - R * .45, ry - R * .5, R * .28, R * .12, -.6, 0, 7); c.fill();
  }
  c.restore();
}
// whole house onto a canvas. T maps the unrotated house space (device px) to the canvas. drawn: list of drawn furniture
function drawHouse(c, M, T, K, D, robotIn, drawn) {
  const noisePat = c.createPattern(noiseCanvas(), "repeat");
  const X = (x) => (x - M.minX) * K, Y = (y) => (M.maxY - y) * K;
  const set = () => c.setTransform(...T), id = () => c.setTransform(1, 0, 0, 1, 0, 0);
  const union = () => { c.beginPath(); M.rooms.forEach((r) => { r.poly.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath(); }); };
  const path = (poly) => { c.beginPath(); poly.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath(); };
  set(); c.save(); c.shadowColor = "rgba(46,34,22,.34)"; c.shadowBlur = 40 * D; c.shadowOffsetX = 12 * D; c.shadowOffsetY = 18 * D;
  c.fillStyle = "#ebe7e0"; union(); c.fill(); c.restore();
  M.rooms.forEach((r) => {
    set(); c.save(); path(r.poly); c.clip();
    const xs = r.poly.map((p) => X(p[0])), ys = r.poly.map((p) => Y(p[1]));
    const bx0 = Math.min(...xs) - 4, bx1 = Math.max(...xs) + 4, by0 = Math.min(...ys) - 4, by1 = Math.max(...ys) + 4;
    const R = rng(r.id * 991);
    if (r.mat == 1) wood(c, R, bx0, by0, bx1, by1, r.dir, K, D); else tiles(c, R, r, bx0, by0, bx1, by1, K, D, X, Y);
    c.globalCompositeOperation = "soft-light"; c.globalAlpha = .28; c.fillStyle = noisePat; c.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    c.restore();
  });
  set(); M.furniture.forEach((f) => { furniture(c, f, X, Y, K, D, noisePat); if (drawn) drawn.push({ room: f.room, type: f.type, name: f.name }); });
  const wl = document.createElement("canvas"); wl.width = c.canvas.width; wl.height = c.canvas.height; const w = wl.getContext("2d"); w.setTransform(...T);
  const seen = new Set(), segs = [];
  M.rooms.forEach((r) => r.walls.forEach((s) => { const k = [Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])].join(); if (!seen.has(k)) { seen.add(k); segs.push(s); } }));
  w.lineCap = "square"; w.strokeStyle = "#000";
  segs.filter((s) => s[4] == 0).forEach((s) => { w.lineWidth = 120 * K; w.beginPath(); w.moveTo(X(s[0]), Y(s[1])); w.lineTo(X(s[2]), Y(s[3])); w.stroke(); });
  w.globalCompositeOperation = "destination-out"; w.lineCap = "butt";
  M.doors.forEach((d) => { w.lineWidth = 300 * K; w.beginPath(); w.moveTo(X(d[0]), Y(d[1])); w.lineTo(X(d[2]), Y(d[3])); w.stroke(); });
  w.globalCompositeOperation = "source-over"; w.lineCap = "square";
  segs.filter((s) => s[4] == 1).forEach((s) => { w.lineWidth = 230 * K; w.beginPath(); w.moveTo(X(s[0]), Y(s[1])); w.lineTo(X(s[2]), Y(s[3])); w.stroke(); });
  w.setTransform(1, 0, 0, 1, 0, 0); w.globalCompositeOperation = "source-in";
  const wg = w.createLinearGradient(0, 0, wl.width, wl.height); wg.addColorStop(0, "#fbfaf7"); wg.addColorStop(1, "#e6e2db"); w.fillStyle = wg; w.fillRect(0, 0, wl.width, wl.height);
  w.globalCompositeOperation = "source-atop"; w.globalAlpha = .16; w.fillStyle = w.createPattern(noiseCanvas(), "repeat"); w.fillRect(0, 0, wl.width, wl.height); w.globalAlpha = 1;
  id(); c.save();
  c.shadowColor = "rgba(52,36,20,.42)"; c.shadowBlur = 18 * D; c.shadowOffsetX = 0; c.shadowOffsetY = 0; c.drawImage(wl, 0, 0);
  c.shadowColor = "rgba(52,36,20,.30)"; c.shadowBlur = 5 * D; c.drawImage(wl, 0, 0);
  c.shadowColor = "rgba(40,30,20,.30)"; c.shadowBlur = 14 * D; c.shadowOffsetX = 5 * D; c.shadowOffsetY = 8 * D; c.drawImage(wl, 0, 0);
  c.shadowColor = "rgba(40,30,20,.45)"; c.shadowBlur = 2.5 * D; c.shadowOffsetX = 1.2 * D; c.shadowOffsetY = 2 * D; c.drawImage(wl, 0, 0);
  c.shadowColor = "rgba(255,255,255,.95)"; c.shadowBlur = 0; c.shadowOffsetX = -.7 * D; c.shadowOffsetY = -.7 * D; c.drawImage(wl, 0, 0);
  c.restore();
  set(); c.save(); union(); c.clip(); id();
  const cw = c.canvas.width, chh = c.canvas.height;
  const g = c.createLinearGradient(0, 0, cw, chh * .4); g.addColorStop(0, "rgba(255,240,214,.22)"); g.addColorStop(.45, "rgba(255,248,236,.04)"); g.addColorStop(1, "rgba(30,34,60,.10)");
  c.fillStyle = g; c.fillRect(0, 0, cw, chh); c.restore();
  set(); dockArt(c, M, X, Y, K, D, robotIn); id();
}
// house canvas at s css px per mm; rot = quarter turn (landscape)
function houseCanvas(cv, M, s, pad, rot, robotIn, drawn) {
  const D = window.devicePixelRatio || 1;
  cv.width = Math.round(((rot ? M.HH : M.HW) * s + 2 * pad) * D); cv.height = Math.round(((rot ? M.HW : M.HH) * s + 2 * pad) * D);
  const c = cv.getContext("2d");
  const K = s * D; drawHouse(c, M, rot ? [0, -1, 1, 0, pad * D, (pad + M.HW * s) * D] : [1, 0, 0, 1, pad * D, pad * D], K, D, robotIn, drawn); c.setTransform(1, 0, 0, 1, 0, 0); return c;
}

// ---------- the room behind (scene) ----------
function planksTex(gk = 1) {
  const W = 1520, H = 4800, t = document.createElement("canvas"); t.width = W; t.height = H; const c = t.getContext("2d"); const R = rng(4242); const pw = 190;
  for (let x = 0; x < W; x += pw) {
    let y = -R() * 2200; const y0 = y;
    while (y < y0 + H) {
      const L = 900 + R() * 1500, h = 30 + R() * 8, s = 28 + R() * 12, l = 56 + R() * 12;
      const grains = []; const n = 6 + R() * 7 | 0; for (let i = 0; i < n; i++) grains.push([R() * pw, (.4 + R() * 1.6), .004 + R() * .012, R() * 6, 30 + R() * 16, .08 + R() * .18, (.5 + R() * 1.1)]);
      R() < .14 && (R(), R()); // keeps the mockup's random sequence (its knots are not drawn)
      for (const off of [0, H]) {
        const yy = y + off; if (yy > H || yy + L < 0) continue;
        const g = c.createLinearGradient(x, 0, x + pw, 0); g.addColorStop(0, `hsl(${h},${s}%,${l - 3}%)`); g.addColorStop(.5, `hsl(${h},${s}%,${l + 2}%)`); g.addColorStop(1, `hsl(${h},${s}%,${l - 2}%)`);
        c.fillStyle = g; c.fillRect(x, yy, pw, L);
        grains.forEach(([gx, amp, fr, ph, gl, ga, lw]) => { c.strokeStyle = `hsla(${h - 6},45%,${gl - (gk > 1 ? 3 : 0)}%,${Math.min(.7, ga * gk)})`; c.lineWidth = lw * Math.sqrt(gk); c.beginPath(); for (let q = 0; q <= L; q += 6) { const xx = x + gx + Math.sin(q * fr + ph) * amp * 3; q ? c.lineTo(xx, yy + q) : c.moveTo(xx, yy + q); } c.stroke(); });
        c.fillStyle = "rgba(55,32,15,.55)"; c.fillRect(x, yy, pw, 2.5);
      }
      y += L;
    }
    c.fillStyle = "rgba(50,30,14,.6)"; c.fillRect(x, 0, 2.5, H); c.fillStyle = "rgba(255,236,210,.18)"; c.fillRect(x + 2.5, 0, 2, H);
  }
  c.globalCompositeOperation = "soft-light"; c.globalAlpha = .35; c.fillStyle = c.createPattern(noiseCanvas(), "repeat"); c.fillRect(0, 0, W, H);
  return t;
}
// The station backdrop is independent of the saved maps and their room materials.
// Texture coordinates are millimetres. Each surface repeats on whole tile/board edges.
const FLOOR_STYLES = {
  // kind, hue, saturation, lightness, grout
  terracotta:     ["clay", 17, 52, 52, "#b69b81"],
  tile_sand:      ["tile", 36, 24, 76, "#9d9180"],
  tile_gray:      ["tile", 210, 4, 65, "#727271"],
  tile_graphite:  ["tile", 213, 6, 35, "#858381"],
  laminate_ash:   ["board", 37, 26, 78],
  laminate_oak:   ["board", 33, 47, 62],
  laminate_gray:  ["board", 28, 6, 56],
  laminate_walnut: ["board", 23, 35, 38],
};

// Layer different scales of the same seeded noise. Long, narrow patches give
// the boards fibres, square patches give the tiles a cloudy fired surface.
function surfaceGrain(c, layers) {
  c.save();
  c.globalCompositeOperation = "soft-light";
  for (const [sx, sy, alpha] of layers) {
    const pat = c.createPattern(noiseCanvas(), "repeat");
    pat.setTransform(new DOMMatrix([sx, 0, 0, sy, 0, 0]));
    c.fillStyle = pat; c.globalAlpha = alpha;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  }
  c.restore();
}

function tileTex([kind, hue, sat, light, grout]) {
  const clay = kind === "clay", size = clay ? 320 : 480, gap = clay ? 9 : 4;
  const t = document.createElement("canvas"); t.width = t.height = size * (clay ? 5 : 3);
  const c = t.getContext("2d"), R = rng(781);
  c.fillStyle = grout; c.fillRect(0, 0, t.width, t.height);
  for (let y = 0; y < t.height; y += size) for (let x = 0; x < t.width; x += size) {
    const h = hue + (R() - .5) * (clay ? 7 : 2), l = light + (R() - .5) * (clay ? 10 : 4);
    const d = size - gap, r = clay ? 5 + R() * 5 : 2;
    c.save(); c.translate(x + gap / 2, y + gap / 2);
    rr(c, 0, 0, d, d, r);
    c.strokeStyle = "rgba(45,28,16,.36)"; c.lineWidth = clay ? 5 : 2; c.stroke();
    c.clip();
    const tone = c.createLinearGradient(0, d, d, 0);
    tone.addColorStop(0, `hsl(${h},${sat}%,${l + 2}%)`);
    tone.addColorStop(1, `hsl(${h},${sat}%,${l - 2}%)`);
    c.fillStyle = tone; c.fillRect(0, 0, d, d);
    const bevel = c.createLinearGradient(0, d, d, 0);
    bevel.addColorStop(0, "rgba(255,244,215,.46)"); bevel.addColorStop(1, "rgba(56,29,12,.42)");
    c.strokeStyle = bevel; c.lineWidth = clay ? 7 : 3; c.stroke();
    if (clay) {
      // Soft variations in the firing and a few tiny pores in the glaze.
      for (let i = 0; i < 32; i++) {
        const a = R() * d, b = R() * d, radius = 12 + R() * 82;
        const wash = c.createRadialGradient(a, b, 0, a, b, radius);
        const tint = R() < .5 ? "255,198,120" : "90,31,16";
        wash.addColorStop(0, `rgba(${tint},.14)`); wash.addColorStop(1, `rgba(${tint},0)`);
        c.fillStyle = wash; c.fillRect(a - radius, b - radius, radius * 2, radius * 2);
      }
      c.fillStyle = "rgba(80,35,16,.26)";
      for (let i = 0; i < 130; i++) c.fillRect(R() * d, R() * d, 1 + R() * 2, 1 + R() * 2);
    }
    c.restore();
  }
  surfaceGrain(c, clay ? [[23, 23, .42], [6, 6, .32], [1, 1, .52]] : [[45, 45, .22], [8, 8, .15], [1, 1, .3]]);
  return t;
}

function laminateTex([, hue, sat, light]) {
  const t = document.createElement("canvas"), w = 190, len = 1280;
  t.width = w * 8; t.height = len * 2;
  const c = t.getContext("2d"), R = rng(7312);
  for (let col = 0; col < 8; col++) for (let row = 0; row < 2; row++) {
    const x = col * w, y = row * len - (col * 5 % 8) * len / 8;
    const h = hue + R() * 4 - 2, l = light + R() * 9 - 4.5;
    const centre = 34 + R() * (w - 68), knot = 250 + R() * (len - 500), phase = R() * 6;
    const lines = [];
    for (let u = -10; u < w + 10; u += 2 + R() * 3) {
      const path = new Path2D(), delta = u - centre;
      const bend = Math.sign(delta) * 19 * Math.exp(-Math.abs(delta) / 35);
      for (let v = 0; v <= len; v += 16) {
        const drift = 5 * Math.sin(v * .005 + phase) + 2 * Math.sin(v * .012 + u * .043);
        const grain = bend * Math.exp(-(((v - knot) / (75 + Math.abs(delta) * 4)) ** 2));
        path.lineTo(u + drift + grain + R() * .8, v);
      }
      lines.push([path, .5 + R() * 2.5, R() < .65 ? "rgba(42,23,11,.13)" : "rgba(255,244,212,.13)"]);
    }
    for (const top of y < 0 ? [y, y + t.height] : [y]) {
      c.save(); c.translate(x, top); c.beginPath(); c.rect(0, 0, w, len); c.clip();
      const tone = c.createLinearGradient(0, 0, w, 0);
      for (const [pos, dl] of [[0, -3], [.36, 2], [.8, -1], [1, 1]]) tone.addColorStop(pos, `hsl(${h},${sat}%,${l + dl}%)`);
      c.fillStyle = tone; c.fillRect(0, 0, w, len);
      for (const [path, width, colour] of lines) { c.lineWidth = width; c.strokeStyle = colour; c.stroke(path); }
      c.fillStyle = "rgba(40,26,15,.53)"; c.fillRect(0, 0, 2, len); c.fillRect(0, 0, w, 2);
      c.fillStyle = "rgba(255,247,233,.28)"; c.fillRect(2, 0, 2, len); c.fillRect(0, 2, w, 2);
      c.restore();
    }
  }
  surfaceGrain(c, [[14, 240, .27], [2, 46, .42], [1, 1, .24]]);
  return t;
}

// Keep one shared texture, even when trying every finish in the dashboard editor.
let floorTex;
function floorSpec(style) {
  return typeof style === "string" && Object.prototype.hasOwnProperty.call(FLOOR_STYLES, style) ? FLOOR_STYLES[style] : null;
}
function floorTexture(spec) {
  if (!floorTex || floorTex.spec !== spec) {
    const canvas = !spec ? planksTex() : spec[0] === "board" ? laminateTex(spec) : tileTex(spec);
    floorTex = { spec, canvas };
  }
  return floorTex.canvas;
}

function drawScene(cv, W, H, m, DAY, PHONE, floorStyle) {
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext("2d");
  const cx = m.left + m.width / 2, yF = m.feet ?? m.top + m.height * .985;
  // In wall mode, project the rear edge from the same pinhole camera as
  // the floor. Scale the focal length with the artwork on every screen size.
  const hcam = m.wall ? 360 : 600, sF = m.width / (m.wall?.width || 460);
  const yh = yF - sF * hcam, Fz = m.wall ? 2050 * sF : PHONE ? 820 : 1000;
  const yWB = m.wall ? yh + hcam * Fz / (2050 + m.wall.depth) : yh + hcam * Fz / 2500;
  const spec = floorSpec(floorStyle);
  const capY = PHONE ? yF + 260 : 1e9;
  const pat = c.createPattern(floorTexture(spec), "repeat");
  for (let py = Math.max(0, Math.floor(yWB * dpr)); py < cv.height; py++) {
    const y = (py + .5) / dpr; let s, v;
    if (m.wall || spec || y < capY) { s = (y - yh) / hcam; v = hcam * Fz / (y - yh); } else { s = (capY - yh) / hcam; v = hcam * Fz / (capY - yh) - (y - capY) / s; }
    pat.setTransform(new DOMMatrix([dpr * s, 0, 0, 1, dpr * (cx + 137 * s), py - v * 1.0])); // one texture for the whole floor: a blurred far texture showed as a band; the soft depth of field below is enough
    c.fillStyle = pat; c.fillRect(0, py, cv.width, 1);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!m.wall) { // depth of field: far floor softly out of focus
    const b = blurred(cv, 3.5 * dpr), bc = b.getContext("2d"); bc.globalCompositeOperation = "destination-in";
    const g = bc.createLinearGradient(0, yWB * dpr, 0, (yF - 30) * dpr); g.addColorStop(0, "#000"); g.addColorStop(.55, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); bc.fillStyle = g; bc.fillRect(0, 0, b.width, b.height);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(b, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const wallG = c.createLinearGradient(0, 0, 0, yWB);
  if (DAY) { wallG.addColorStop(0, "#ddd5ca"); wallG.addColorStop(1, "#e9e3da"); } else { wallG.addColorStop(0, "#17120e"); wallG.addColorStop(1, "#2b221b"); }
  c.fillStyle = wallG; c.fillRect(0, 0, W, yWB);
  c.save(); c.beginPath(); c.rect(0, 0, W, yWB); c.clip();
  const glow = (x, y, rx, ry, col, op) => { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); c.globalCompositeOperation = op; c.fillStyle = g; c.fillRect(-rx, -rx, 2 * rx, 2 * rx); c.restore(); };
  if (DAY) {
    const wb = document.createElement("canvas"); wb.width = Math.max(1, Math.round(W / 8)); wb.height = Math.max(1, Math.round(yWB / 8)); const wc = wb.getContext("2d"); wc.scale(1 / 8, 1 / 8);
    wc.fillStyle = "rgba(255,252,240,.75)"; wc.beginPath(); wc.moveTo(W * .04, yWB * .18); wc.lineTo(W * .30, yWB * .10); wc.lineTo(W * .36, yWB * .86); wc.lineTo(W * .09, yWB * .95); wc.fill();
    wc.fillStyle = "rgba(255,250,236,.5)"; wc.beginPath(); wc.moveTo(W * .40, yWB * .08); wc.lineTo(W * .52, yWB * .05); wc.lineTo(W * .58, yWB * .8); wc.lineTo(W * .45, yWB * .84); wc.fill();
    c.save(); c.globalCompositeOperation = "screen"; c.imageSmoothingQuality = "high"; c.drawImage(blurred(wb, 2), 0, 0, W, yWB); c.restore();
    glow(cx, yWB * .6, W * .45, yWB * .9, "rgba(255,255,255,.35)", "screen");
  } else {
    const LX = Math.max(60, cx - W * .17); glow(LX, yWB * .52, Math.min(W * .38, 470), yWB * 1.1, "rgba(255,192,124,.6)", "screen");
    glow(W * .9, yWB * .2, W * .5, yWB, "rgba(0,0,0,.12)", "source-over");
    glow(W * .80, yWB * .45, W * .28, yWB * .9, "rgba(255,190,130,.08)", "screen");
  }
  c.globalCompositeOperation = "soft-light"; c.globalAlpha = DAY ? .35 : .1; c.fillStyle = c.createPattern(noiseCanvas(), "repeat"); c.fillRect(0, 0, W, yWB);
  c.restore();
  const sWB = (yWB - yh) / hcam, bb = 80 * sWB;
  let g = c.createLinearGradient(0, yWB - bb, 0, yWB);
  if (DAY) { g.addColorStop(0, "#fbf9f5"); g.addColorStop(.12, "#efebe4"); g.addColorStop(1, "#ddd7cd"); } else { g.addColorStop(0, "#5a4c40"); g.addColorStop(.12, "#3e342c"); g.addColorStop(1, "#2a231d"); }
  c.fillStyle = g; c.fillRect(0, yWB - bb, W, bb); c.fillStyle = DAY ? "rgba(255,255,255,.95)" : "rgba(255,228,196,.30)"; c.fillRect(0, yWB - bb, W, 1.2); c.fillStyle = DAY ? "rgba(60,40,20,.12)" : "rgba(0,0,0,.35)"; c.fillRect(0, yWB - bb - 1, W, 1);
  c.save(); c.beginPath(); c.rect(0, 0, W, yWB); c.clip();
  if (!DAY) glow(Math.max(30, cx - W * .2), yWB, Math.min(W * .4, 520), bb * 3, "rgba(255,200,140,.22)", "screen"); c.restore();
  g = c.createLinearGradient(0, yWB, 0, yWB + 22); g.addColorStop(0, DAY ? "rgba(60,40,20,.28)" : "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, yWB, W, 22);
  const fl = (fn) => { c.save(); c.beginPath(); c.rect(0, yWB, W, H - yWB); c.clip(); fn(); c.restore(); };
  fl(() => {
    if (DAY) {
      const v = c.createLinearGradient(0, yWB, 0, H); v.addColorStop(0, "rgba(255,250,240,.16)"); v.addColorStop(1, "rgba(90,60,30,.10)"); c.globalCompositeOperation = "soft-light"; c.fillStyle = v; c.fillRect(0, yWB, W, H - yWB);
      glow(W * .2, yWB + 40, W * .16, 90, "rgba(255,252,240,.40)", "screen");
      c.globalCompositeOperation = "multiply"; const vg = c.createRadialGradient(cx, yF, 50, cx, yF, W * .9); vg.addColorStop(0, "#fff"); vg.addColorStop(1, "#d8cbbd"); c.fillStyle = vg; c.fillRect(0, yWB, W, H - yWB);
    } else {
      c.save(); c.translate(cx, yF + 10); c.scale(1, .42);
      const pg = c.createRadialGradient(0, 0, 0, 0, 0, Math.max(W * .85, 560)); pg.addColorStop(0, "#fff2e2"); pg.addColorStop(.32, "#b8977a"); pg.addColorStop(.75, "#5e4838"); pg.addColorStop(1, "#3d2e24");
      c.globalCompositeOperation = "multiply"; c.fillStyle = pg; c.fillRect(-3000, -30000, 6000, 60000); c.restore();
      const dg = c.createLinearGradient(0, yWB, 0, yWB + 90); dg.addColorStop(0, "rgba(20,12,6,.55)"); dg.addColorStop(1, "rgba(20,12,6,0)"); c.fillStyle = dg; c.fillRect(0, yWB, W, 90);
      glow(Math.max(30, cx - W * .2), yWB + 30, Math.min(W * .26, 320), 46, "rgba(255,200,140,.22)", "screen");
      glow(Math.max(30, cx - W * .2) + 60, yWB + 120, Math.min(W * .32, 380), 150, "rgba(255,190,120,.14)", "screen");
      glow(cx - 30, yF + 6, m.width * .95, m.width * .28, "rgba(255,214,170,.20)", "screen");
      if (PHONE) { const lg = c.createLinearGradient(0, capY, 0, H); lg.addColorStop(0, "rgba(0,0,0,0)"); lg.addColorStop(.15, "rgba(0,0,0,.1)"); lg.addColorStop(1, "rgba(0,0,0,.3)"); c.globalCompositeOperation = "source-over"; c.fillStyle = lg; c.fillRect(0, capY, W, H - capY); }
    }
  });
  // On phones the slider text sits directly over the floor, without a glass panel.
  if (PHONE && DAY && spec && spec[3] < 60) {
    const light = c.createLinearGradient(0, Math.max(yWB, H - 350), 0, H);
    light.addColorStop(0, "rgba(255,249,240,0)"); light.addColorStop(.64, "rgba(255,249,240,.42)");
    c.fillStyle = light; c.fillRect(0, yWB, W, H - yWB);
  }
  c.save(); c.globalCompositeOperation = "multiply";
  const vg = c.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .45, W / 2, H * .5, Math.hypot(W, H) * .62); vg.addColorStop(0, "#fff"); vg.addColorStop(1, DAY ? "#e6ddd2" : "#7a6a5e"); c.fillStyle = vg; c.fillRect(0, 0, W, H); c.restore();
}

// the station photo: its faint alpha fringe trimmed (the mockup's SVG filter, baked), and a version with the robot bay empty
function trimAlpha(c) { const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.max(0, Math.min(255, d.data[i] * 1.6 - 153)); c.putImageData(d, 0, 0); }
function paintBay(c, im) {
  c.save(); c.beginPath(); c.rect(0, 1004, 450, 81); c.clip(); c.translate(900, 0); c.scale(-1, 1); c.drawImage(im, 0, 0); c.restore();
  const x0 = 64, x1 = 836, yT = 737, yB = 848, yF = 1026;
  // back wall and floor plate of the empty bay: the station's own white, lit from the front
  let g = c.createLinearGradient(0, yT, 0, yB); g.addColorStop(0, "#d7d4ce"); g.addColorStop(.4, "#e8e6e2"); g.addColorStop(1, "#f1efec"); c.fillStyle = g; c.fillRect(x0, yT, x1 - x0, yB - yT);
  g = c.createLinearGradient(0, yB, 0, yF); g.addColorStop(0, "#e9e7e3"); g.addColorStop(1, "#faf9f7"); c.fillStyle = g; c.fillRect(x0, yB, x1 - x0, yF - yB);
  c.fillStyle = "rgba(60,54,48,.14)"; c.fillRect(x0, yB - 1, x1 - x0, 2);
  const tb = [285, 615, 878], tf = [215, 685, 975];
  const tray = () => { c.beginPath(); c.moveTo(tb[0] + 8, tb[2]); c.lineTo(tb[1] - 8, tb[2]); c.quadraticCurveTo(tb[1], tb[2], tb[1] + 1, tb[2] + 6); c.lineTo(tf[1], tf[2] - 10); c.quadraticCurveTo(tf[1] + 2, tf[2], tf[1] - 12, tf[2]); c.lineTo(tf[0] + 12, tf[2]); c.quadraticCurveTo(tf[0] - 2, tf[2], tf[0], tf[2] - 10); c.lineTo(tb[0] - 1, tb[2] + 6); c.quadraticCurveTo(tb[0], tb[2], tb[0] + 8, tb[2]); c.closePath(); };
  // mop wash tray: light grey ribs, not a dark ramp
  tray(); g = c.createLinearGradient(0, tb[2], 0, tf[2]); g.addColorStop(0, "#cfccc7"); g.addColorStop(1, "#e2e0dc"); c.fillStyle = g; c.fill();
  c.save(); tray(); c.clip();
  for (let k = 1; k < 9; k++) { const t = k / 9, y = tb[2] + (tf[2] - tb[2]) * t, xa = tb[0] + (tf[0] - tb[0]) * t, xb = tb[1] + (tf[1] - tb[1]) * t; c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(xa, y, xb - xa, 1.6 + t * 1.4); c.fillStyle = "rgba(60,54,48,.12)"; c.fillRect(xa, y + 1.6 + t * 1.4, xb - xa, 1.2); }
  g = c.createLinearGradient(0, tb[2], 0, tb[2] + 24); g.addColorStop(0, "rgba(60,54,48,.18)"); g.addColorStop(1, "rgba(60,54,48,0)"); c.fillStyle = g; c.fillRect(0, tb[2], 900, 24);
  c.restore();
  tray(); c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 2; c.save(); c.beginPath(); c.rect(0, tf[2] - 14, 900, 20); c.clip(); tray(); c.stroke(); c.restore();
  [395, 505].forEach((cx) => { const w = 46, h = 9, y = yB + 6; g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#f4f4f2"); g.addColorStop(.5, "#b4b3af"); g.addColorStop(1, "#dcdbd7"); c.fillStyle = "rgba(60,54,48,.16)"; rr(c, cx - w / 2 - 2, y - 1, w + 4, h + 4, 4); c.fill(); c.fillStyle = g; rr(c, cx - w / 2, y, w, h, 3); c.fill(); });
  // soft ambient occlusion under the lid and at the side walls
  g = c.createLinearGradient(0, yT, 0, yT + 60); g.addColorStop(0, "rgba(60,54,48,.22)"); g.addColorStop(1, "rgba(60,54,48,0)"); c.fillStyle = g; c.fillRect(x0, yT, x1 - x0, 60);
  g = c.createLinearGradient(x0, 0, x0 + 70, 0); g.addColorStop(0, "rgba(60,54,48,.14)"); g.addColorStop(1, "rgba(60,54,48,0)"); c.fillStyle = g; c.fillRect(x0, yT, 70, yF - yT);
  g = c.createLinearGradient(x1, 0, x1 - 70, 0); g.addColorStop(0, "rgba(60,54,48,.12)"); g.addColorStop(1, "rgba(60,54,48,0)"); c.fillStyle = g; c.fillRect(x1 - 70, yT, 70, yF - yT);
}
const STATION = { src: new URL("./station.png", import.meta.url).href, docked: null, away: null, loading: null };
function stationImages() {
  if (STATION.loading) return STATION.loading;
  STATION.loading = new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      try {
        const a = document.createElement("canvas"); a.width = im.naturalWidth; a.height = im.naturalHeight; const ac = a.getContext("2d"); ac.drawImage(im, 0, 0); trimAlpha(ac);
        STATION.docked = a.toDataURL();
        const b = document.createElement("canvas"); b.width = a.width; b.height = a.height; const bc = b.getContext("2d"); bc.drawImage(im, 0, 0); paintBay(bc, im); trimAlpha(bc);
        STATION.away = b.toDataURL();
      } catch (e) { STATION.docked = STATION.away = STATION.src; }
      res();
    };
    im.onerror = () => { STATION.docked = STATION.away = ""; res(); };
    im.src = STATION.src;
  });
  return STATION.loading;
}

// Device discovery publishes the model via MQTT. Never interpret a missing or
// unavailable water sensor as evidence of a permanent plumbing connection.
function x50Master(hass, id) {
  const device = hass?.devices?.[hass?.entities?.[id]?.device_id];
  const attrs = hass?.states?.[id]?.attributes;
  const model = device?.model_id || device?.model || attrs?.model_id || attrs?.model || "";
  const matches = (name) => /(?:^|\.)r9434j$|\bx50[ _-]+master\b/i.test(name);
  return matches(model) || matches(device?.model || "") ||
    (!model && (matches(attrs?.friendly_name || "") || /^(dreame_)?x50_master$/i.test(id?.slice(7))));
}

// Measure transparent padding once, on a small copy. Do not read pixels from
// remote images. A rectangular image or an unreadable canvas uses the full frame.
function artworkBounds(im) {
  if (new URL(im.src).origin !== location.origin) return null;
  try {
    const cv = document.createElement("canvas"), n = 256;
    cv.width = cv.height = n;
    const c = cv.getContext("2d"); c.drawImage(im, 0, 0, n, n);
    const pixels = c.getImageData(0, 0, n, n).data;
    let left = n, right = 0, bottom = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (pixels[4 * (y * n + x) + 3] < 128) continue;
      left = Math.min(left, x); right = Math.max(right, x + 1); bottom = y + 1;
    }
    if (right - left < n / 4 || bottom < n / 4) return null;
    return { centre: (left + right) / (2 * n), width: (right - left) / n, bottom: bottom / n };
  } catch { return null; }
}

const X50_ART = {
  docked: new URL("./x50-master-docked.png", import.meta.url).href,
  away: new URL("./x50-master-away.png", import.meta.url).href,
};

function stationArtwork(card) {
  const cfg = card._cfg;
  const preset = card._compactDock;
  const docked = cfg.station_image || (preset && X50_ART.docked);
  const away = cfg.station_image ? cfg.station_image_away : preset && X50_ART.away;
  const key = docked ? JSON.stringify([docked, away]) : "";
  if (key === card._stationKey) return;
  card._stationKey = key;
  card._stationRatio = 1085 / 900;
  card._stationPics = STATION;
  card._bounds = null;
  const fallback = () => stationImages().then(() => {
    if (card._root && card._stationKey === key) card._update();
  });
  if (!docked) { fallback(); return; }
  const im = new Image();
  im.onerror = () => { if (card._stationKey === key) fallback(); };
  im.onload = () => {
    if (card._stationKey !== key) return;
    card._stationRatio = im.naturalHeight / im.naturalWidth;
    card._bounds = artworkBounds(im);
    card._stationPics = { docked, away: docked };
    if (card._root) card._full();
    if (away && away !== docked) {
      const other = new Image();
      other.onload = () => {
        if (card._stationKey !== key) return;
        card._stationPics.away = away;
        if (card._root) card._update();
      };
      other.src = away;
    }
  };
  im.src = docked;
}

const HTML = `
<div class="screen" part="screen">
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs class="defs">
  <filter id="lensP" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage class="lm" data-band=".30" result="map" preserveAspectRatio="none" x="0" y="0" width="100%" height="100%"/><feDisplacementMap in="SourceGraphic" in2="map" scale="40" xChannelSelector="R" yChannelSelector="G"/></filter>
  <filter id="lensR" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage class="lm" data-band=".42" result="map" preserveAspectRatio="none" x="0" y="0" width="100%" height="100%"/><feDisplacementMap in="SourceGraphic" in2="map" scale="44" xChannelSelector="R" yChannelSelector="G"/></filter>
  <filter id="lensL" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage class="lm" data-band=".5" result="map" preserveAspectRatio="none" x="0" y="0" width="100%" height="100%"/><feDisplacementMap in="SourceGraphic" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter>
</defs></svg>
<div class="room"><canvas class="scene" aria-hidden="true"></canvas><div class="scene-plane"><img class="room-photo" alt=""><div class="x50-bay"><img alt="" hidden></div><div class="bay-light"><i class="x50-led"></i></div></div></div>
<div class="first">
  <header class="state t" aria-live="polite">
    <div class="eyebrow"></div>
    <h1><span class="ttl">…</span><span class="pc"></span><span class="batt" aria-hidden="true"></span></h1>
    <p class="sub"></p>
  </header>
  <div class="ground" aria-hidden="true"></div>
  <div class="machine" role="img">
    <div class="contact"></div><div class="contact tight"></div>
    <img class="refl" alt=""><img class="photo" alt="">
    <div class="tank dirty"><div class="liq"></div><i class="ts"><s></s><span>Dirty water</span><b></b></i></div>
    <div class="tank clean"><div class="liq"></div><i class="ts"><s></s><span>Clean water</span><b></b></i></div>
    <div class="tank det"><i class="a"><em>Std</em></i><i class="b"><em>Pet</em></i><i class="ts"><s></s><span>Detergent</span><b></b></i></div>
    <div class="tank bag"><div class="liq"></div><i class="ts"><s></s><span>Dust bag</span><b></b></i></div>
    <img class="warm" alt=""><img class="shade" alt="">
    <div class="halo"></div><div class="occl"></div>
    <div class="bayq" aria-hidden="true">${svg("home")}<span></span></div>
  </div>
  <div class="stacts" role="group" aria-label="Station">
    <button class="lg cap" data-act="wash" data-pk="wash">${svg("drop")}<span>Wash mops</span></button>
    <button class="lg cap" data-act="dry" data-pk="dry">${svg("dry")}<span>Dry</span></button>
    <button class="lg cap" data-act="empty" data-pk="empty">${svg("empty")}<span>Empty bin</span></button>
  </div>

  <section class="lg panel main" aria-label="Map and more">
    <div class="phead">
      <b class="ptitle t"></b>
      <div class="seg ptabs" role="tablist" aria-label="Panels">
        <span class="lg well"></span><span class="lg lens"></span>
        <button class="t" role="tab" data-tab="map">${svg("map", 24)}Map</button>
        <button class="t" role="tab" data-tab="drive">${svg("drive", 24)}Drive</button>
        <button class="t" role="tab" data-tab="shortcuts">${svg("bolt", 24)}Shortcuts</button>
        <button class="t" role="tab" data-tab="care">${svg("heart", 24)}Care</button>
      </div>
      <button class="lg cap dnd t" data-act="dnd" data-pk="dnd">${svg("moon")}<b></b></button>
    </div>
    <div class="pane map">
      <div class="planwrap">
        <div class="plan">
          <div class="glow"></div>
          <canvas class="house" aria-hidden="true"></canvas>
          <svg class="ov" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Floor plan: tap rooms to select them"><g class="fx"></g><g class="sels"></g><g class="robot"></g><rect class="zone" style="display:none"/><line class="stem" stroke="rgba(255,255,255,.95)" stroke-width="1.5"/><circle class="anchor" r="5" style="display:none"/></svg>
          <div class="lbls"></div>
          <div class="lg callout"><div class="ct"><b></b><small></small></div><button class="lg tint go" data-act="clean" data-pk="clean">Clean</button><button class="x" data-act="unsel" aria-label="Clear selection">${svg("close")}</button></div>
        </div>
        <div class="maptools">
          <button class="lg round rbtn" data-act="zone" aria-label="Zone clean: draw a rectangle on the plan" aria-pressed="false">${svg("zone")}</button>
          <button class="lg round rbtn" data-act="layers" aria-label="Map layers" aria-expanded="false" hidden>${svg("layers")}</button>
          <button class="lg round rbtn" data-act="locate" data-pk="locate" aria-label="Locate robot">${svg("pin")}</button>
          <button class="lg round rbtn" data-act="vol" aria-label="Robot volume" aria-expanded="false">${svg("vol")}</button>
        </div>
        <div class="lg laypop" role="group" aria-label="Map layers"></div>
        <div class="lg find" role="dialog" aria-label="Found by the robot"></div>
        <div class="lg floors" role="group" aria-label="Floor"></div>
        <div class="lg volpop" role="dialog" aria-label="Robot volume"><span>Volume</span><input type="range" min="0" max="100" step="1" aria-label="Robot volume"><b></b></div>
        <div class="lg banner" role="status">Plan out of date<span class="more">: export it again</span></div>
        <div class="hint t">Drag a rectangle on the plan</div>
      </div>
      <div class="pfoot t"><span class="f1"></span><span class="f2"></span><select class="hist" aria-label="Show the track of a past clean" hidden></select></div>
      <div class="setup" style="display:none"></div>
    </div>
    <div class="pane drive">
      <div class="drv">
        <div class="cam">
          <div class="poster">${svg("video", 20, "width:34px;height:34px;opacity:.55")}<button class="lg cap" data-act="video">${svg("play")}Start live video</button><span>Video starts only when you tap</span></div>
          <div class="stream"></div>
        </div>
        <div class="dgrid">
          <div class="joy" role="application" aria-label="Joystick: hold and drag to drive" tabindex="0">
            <span class="lg well"></span>
            <svg class="chev" viewBox="0 0 150 150"><path data-d="f" d="M66 22l9-8 9 8"/><path data-d="b" d="M66 128l9 8 9-8"/><path data-d="l" d="M22 66l-8 9 8 9"/><path data-d="r" d="M128 66l8 9-8 9"/></svg>
            <div class="lg round puck"></div>
          </div>
          <div class="dside">
            <div class="seg speed" role="radiogroup" aria-label="Drive speed"><span class="lg well"></span><span class="lg lens"></span><button class="on t" role="radio" aria-checked="true" data-speed="slow">Slow</button><button class="t" role="radio" aria-checked="false" data-speed="normal">Normal</button></div>
            <button class="lg stop" data-act="dstop">${"<i></i>"}Stop</button>
          </div>
          <div class="lg panel inset"><canvas aria-hidden="true"></canvas></div>
        </div>
      </div>
    </div>
    <div class="pane shorts"><div class="shlist"></div><button class="sched t" data-act="sk" aria-expanded="false"></button><div class="sk"></div></div>
    <div class="pane care">
      <div class="ctitle t"><b>Consumables</b><span>Remaining life</span></div>
      <div class="rings"></div>
      <div class="ctitle t" style="margin-top:20px"><b>Station</b><span class="lastc"></span></div>
      <div class="stiles"></div>
      <div class="washbox" hidden><div class="ctitle t" style="margin-top:20px"><b>Mop washing</b><span>During a clean</span></div><div class="nlist washset"></div></div>
      <div class="ctitle t" style="margin-top:20px"><b>Next care</b><span>Lowest first</span></div>
      <div class="nlist"></div>
      <div class="phsh"><div class="ctitle t" style="margin-top:20px"><b>Shortcuts</b></div><div class="shlist"></div><button class="sched t" data-act="sk" aria-expanded="false"></button><div class="sk"></div></div>
    </div>
  </section>

  <section class="lg panel dock" aria-label="Clean">
    <div class="row">
      <button class="lg tint start" data-act="primary" data-pk="primary"><span class="orb">${svg("play", 20, "width:18px;height:18px")}</span><span class="tx"><b>Start</b><small></small></span></button>
      <button class="lg round rbtn" data-act="stop" data-pk="stop" aria-label="Stop">${svg("stop")}</button>
      <button class="lg round rbtn" data-act="home" data-pk="home" aria-label="Send to dock">${svg("home")}</button>
    </div>
    <i class="vsep v1"></i>
    <div class="seg mode" role="radiogroup" aria-label="Cleaning mode"><span class="lg well"></span><span class="lg lens"></span></div>
    <i class="vsep v2"></i>
    <div class="slider" role="slider" tabindex="0" aria-label="Suction" aria-valuemin="0" aria-valuemax="3">
      <div class="shead t"><span>Suction</span><b></b></div>
      <div class="track"><span class="well"></span><div class="fillv"></div>
        <i class="dt" style="left:0"></i><i class="dt" style="left:33.33%"></i><i class="dt" style="left:66.67%"></i><i class="dt" style="left:100%"></i>
        <div class="thumb"></div>
      </div>
      <div class="ticks t">${SUCTION.map(([k, l], i) => `<span data-o="${k}" style="left:${(i * 100 / 3).toFixed(2)}%">${l}</span>`).join("")}</div>
    </div>
  </section>

  <nav class="lg tabbar" aria-label="Tabs">
    <span class="lg lens tablens"></span>
    <button class="tab on" data-ptab="clean" aria-current="page">${svg("spark", 24)}Clean</button>
    <button class="tab" data-ptab="map">${svg("map", 24)}Map</button>
    <button class="tab" data-ptab="drive">${svg("drive", 24)}Drive</button>
    <button class="tab" data-ptab="care">${svg("heart", 24)}Care</button>
  </nav>
</div>
</div>`;

// Home Assistant's ha-form owns the selectors and the dashboard owns the preview.
// Translate the vacuum picker to the existing entity_prefix / entities[""] keys.
function movaVacuum(hass, id) {
  if (!id.startsWith("vacuum.")) return false;
  const p = id.slice(7), states = hass?.states || {};
  return !!(states[`sensor.${p}_state`] && (states[`sensor.${p}_self_wash_base_status`] ||
    (states[`camera.${p}_map`] && states[`select.${p}_cleaning_mode`] && states[`sensor.${p}_shortcuts`])));
}

function glassDefaults(hass, unused = []) {
  const robots = Object.keys(hass?.states || {}).filter((id) => movaVacuum(hass, id));
  const id = (unused || []).find((id) => robots.includes(id)) || robots.find((id) => !["unknown", "unavailable"].includes(hass.states[id].state)) || robots[0];
  const prefix = id ? id.slice(7) : "mova_v50";
  const config = { entity_prefix: prefix, theme: "auto", floor_style: "wood" };
  if (id && !hass.states[`camera.${prefix}_realtime`] && hass.states[`camera.${prefix}`]) config.camera_entity = `camera.${prefix}`;
  return config;
}

function glassForm(language, picker) {
  const de = /^de\b/i.test(language), t = (en, german) => de ? german : en;
  const labels = {
    room_photo: t("Room photo", "Raumfoto"),
    room_photo_storage: t("Photo storage", "Fotospeicher"),
    station_profile: t("Station model", "Stationsmodell"), water_supply: t("Water supply", "Wasserversorgung"),
    station_placement: t("Station placement", "Position der Station"),
    robot: t("Robot", "Roboter"), camera_entity: t("Live camera", "Live-Kamera"),
    theme: t("Lighting", "Beleuchtung"), floor_style: t("Floor behind the station", "Boden vor der Station"),
    station_image: t("Robot docked", "Roboter angedockt"), station_image_away: t("Robot away", "Roboter unterwegs"),
    entity_prefix: t("Entity prefix", "Entitätspräfix"), height: t("Card height", "Kartenhöhe"),
    floor_name: t("Floor name", "Etagenname"),
  };
  const hints = {
    room_photo: t("Drive follows the saved photo setting. Import a file below or capture one in Drive.", "Drive übernimmt die Anzeige des Fotos. Datei unten auswählen oder in Drive aufnehmen."),
    room_photo_storage: t("HA syncs devices signed into the same account.", "HA synchronisiert Geräte mit demselben Konto."),
    station_profile: t("Custom image paths below take priority.", "Eigene Bildpfade unten haben Vorrang."),
    water_supply: t("Auto hides the two water tanks for the X50 Master.", "Automatik blendet beim X50 Master beide Wassertanks aus."),
    camera_entity: t("Leave empty to use the robot’s _realtime camera.", "Leer lassen für die _realtime-Kamera des Roboters."),
    station_image: t("Image URL or path, e.g. /local/mova-glass/docked.png", "Bild-URL oder Pfad, z. B. /local/mova-glass/docked.png"),
    station_image_away: t("Optional. Defaults to the docked image.", "Optional. Sonst bleibt das erste Bild sichtbar."),
    entity_prefix: t("Change only if the other entities use a different prefix.", "Nur ändern, wenn die übrigen Entitäten ein anderes Präfix haben."),
    height: t("Automatic when empty, e.g. 800px for a fixed height.", "Leer lassen für automatische Höhe, z. B. 800px für eine feste Höhe."),
  };
  const field = (name, selector = { text: {} }) => ({ name, selector });
  const choice = (name, values) => field(name, { select: { mode: "dropdown",
    options: values.map(([value, en, german]) => ({ value, label: t(en, german) })) } });
  const group = (title, schema) => ({ name: "", type: "expandable", flatten: true, title, schema });
  const prefix = field("entity_prefix");
  return {
    schema: [
      picker ? { ...field("robot", { entity: { filter: { domain: "vacuum" } } }), required: true } : prefix,
      field("camera_entity", { entity: { filter: { domain: "camera" } } }),
      choice("floor_style", [
        ["wood", "Original wood", "Holz (Original)"], ["terracotta", "Terracotta", "Terrakotta"],
        ["tile_sand", "Tile · Sand", "Fliesen · Sand"], ["tile_gray", "Tile · Gray", "Fliesen · Grau"],
        ["tile_graphite", "Tile · Graphite", "Fliesen · Graphit"], ["laminate_ash", "Laminate · Ash", "Laminat · Esche"],
        ["laminate_oak", "Laminate · Oak", "Laminat · Eiche"], ["laminate_gray", "Laminate · Gray", "Laminat · Grau"],
        ["laminate_walnut", "Laminate · Walnut", "Laminat · Nussbaum"],
      ]),
      choice("theme", [["auto", "Follow Home Assistant", "Wie Home Assistant"], ["day", "Day", "Tag"], ["evening", "Evening", "Abend"]]),
      choice("station_placement", [["auto", "Automatic", "Automatisch"], ["classic", "Classic", "Klassisch"], ["wall", "Against the wall", "An der Wand"]]),
      choice("room_photo", [["drive", "Drive", "Drive"], ["off", "Off", "Aus"], ["away", "Only when away", "Nur unterwegs"], ["always", "Always", "Immer"], ["scene", "Dynamic station", "Dynamische Station"]]),
      choice("room_photo_storage", [["ha", "Home Assistant", "Home Assistant"], ["local", "This browser only", "Nur dieser Browser"]]),
      group(t("Station and water", "Station und Wasser"), [
        choice("station_profile", [["auto", "Automatic", "Automatisch"], ["v50", "MOVA V50", "MOVA V50"], ["x50_master", "Dreame X50 Master", "Dreame X50 Master"]]),
        choice("water_supply", [["auto", "Automatic", "Automatisch"], ["plumbed", "Plumbed in", "Festwasseranschluss"], ["tanks", "Water tanks", "Wassertanks"]]),
      ]),
      group(t("Station images", "Stationsbilder"), [field("station_image"), field("station_image_away")]),
      group(t("Advanced", "Erweitert"), [...(picker ? [prefix] : []), field("height"), field("floor_name")]),
    ],
    computeLabel: ({ name }) => labels[name],
    computeHelper: ({ name }) => hints[name],
  };
}

// Legacy IndexedDB records and explicit browser-only storage.
function roomKey(hass, vacuum) {
  return hass?.user?.id && vacuum ? JSON.stringify([hass.user.id, vacuum]) : null;
}
function roomFile(key, value) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("mova-glass-scenes", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("photos");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("photos", value === undefined ? "readonly" : "readwrite");
        const store = tx.objectStore("photos");
        const req = value === undefined ? store.get(key) : value ? store.put(value, key) : store.delete(key);
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject(tx.error);
      } catch (e) { reject(e); }
      finally { db.close(); }
    };
  });
}
const roomChanges = new EventTarget();

// One bounded JPEG per robot in the signed-in user's HA frontend store.
// No image in the dashboard config or public /local directory.
function roomStore(hass, config) {
  return config?.room_photo_storage === "local" || (!config?.room_photo_storage && !hass?.callWS) ? "local" : "ha";
}
function roomSlot(vacuum) { return "mova_glass.photo." + vacuum; }
function roomMode(config) { return config?.room_photo === false ? "off" : config?.room_photo || "drive"; }
function roomShow(record) { return record?.show === "away" ? "away" : "always"; }
function roomSource(record) {
  if (record instanceof Blob) return URL.createObjectURL(record);
  if (record?.file instanceof Blob) return URL.createObjectURL(record.file);
  return typeof record?.jpeg === "string" && record.jpeg.startsWith("data:image/jpeg;base64,") ? record.jpeg : "";
}
async function roomJPEG(file, reference = false) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    let scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    for (const quality of [.91, .84, .78, .72, .68, .64]) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (reference) {
        ctx.fillStyle = "#ddd";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL("image/jpeg", quality);
      if (jpeg.startsWith("data:image/jpeg;base64,") && jpeg.length <= 204800) return jpeg;
      scale *= .84;
    }
    throw Error();
  } finally { bitmap.close(); }
}

async function saveRoom(hass, vacuum, storage, file, show, current, floor, bay) {
  const placement = validBay(bay) ? { bay } : floor == null ? {} : { floor };
  const key = roomKey(hass, vacuum);
  if (!key || !current()) throw Error();
  if (storage === "ha") {
    // A scene preview has already been normalised and capped by roomJPEG.
    const jpeg = typeof file === "string" ? file : file && await roomJPEG(file);
    const value = file ? { jpeg, show, ...placement } : { removed: true };
    if (!current()) throw Error();
    await hass.callWS({ type: "frontend/set_user_data", key: roomSlot(vacuum), value });
  } else {
    if (file) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw Error();
      (await createImageBitmap(file)).close();
    }
    if (!current()) throw Error();
    await roomFile(key, file ? { file, show, ...placement } : null);
  }
  roomChanges.dispatchEvent(new CustomEvent("change", { detail: { key, storage } }));
}
function watchRoom(hass, vacuum, notify) {
  const key = roomSlot(vacuum);
  let stop, closed = false;
  const receive = ({ value }) => { if (!closed) notify(value); };
  const fetch = () => hass.callWS({ type: "frontend/get_user_data", key }).then(receive);
  (async () => {
    try {
      if (hass.connection?.subscribeMessage) {
        try {
          stop = await hass.connection.subscribeMessage(receive, { type: "frontend/subscribe_user_data", key });
          if (closed) stop();
          return;
        } catch { /* Older HA versions can still read on load. */ }
      }
      if (!closed) await fetch();
    } catch { if (!closed) notify(undefined); }
  })();
  return () => { closed = true; stop?.(); };
}

function refreshRoom(card, force = false) {
  const mode = roomMode(card._cfg), hass = card._hass;
  const scene = mode === "scene";
  const vacuum = scene && card._e?.vac ? sceneSlot(card._e.vac) : card._e?.vac;
  const storage = roomStore(hass, card._cfg);
  const key = card.isConnected && ["drive", "always", "away", "scene"].includes(mode) ? roomKey(hass, vacuum) : null;
  const screen = card.$(".screen"), img = card.$(".room-photo");
  const style = () => screen.classList.toggle("photo-away", (card._photoMode === "drive" ? card._driveMode : card._photoMode) === "away");
  const legacy = !scene && !card._cfg?.room_photo_storage;
  if (!force && key === card._roomKey && storage === card._roomStore && legacy === card._roomLegacy &&
      card._roomConnection === hass?.connection) {
    if (card._photoMode !== mode) { card._photoMode = mode; style(); }
    return;
  }
  card._photoMode = mode;
  card._unwatchRoom?.();
  card._unwatchRoom = null;
  card._roomStore = storage;
  card._roomLegacy = legacy;
  card._roomKey = key;
  card._roomConnection = hass?.connection;
  const set = (record) => {
    screen.classList.remove("with-photo", "scene-backdrop", "x50-scene");
    card.$(".scene-plane").removeAttribute("style");
    card._sceneBay = scene && validBay(record?.bay) ? record.bay : null;
    img.removeAttribute("style");
    card._sceneFloor = scene && !card._sceneBay ? Math.max(.15, Math.min(.9, Number(record?.floor) || .6)) : null;
    img.onload = null;
    if (card._roomUrl?.startsWith("blob:")) URL.revokeObjectURL(card._roomUrl);
    img.removeAttribute("src");
    card._roomUrl = roomSource(record);
    card._driveMode = record ? roomShow(record) : null;
    style();
    if (!card._roomUrl) return;
    img.onload = () => {
      screen.classList.add("with-photo");
      if (card._sceneBay) {
        screen.classList.add("x50-scene");
        positionBay(card.$(".x50-bay"), card._sceneBay);
        positionBay(card.$(".bay-light"), card._sceneBay);
      }
      if (scene) { screen.classList.add("scene-backdrop"); card._full(); }
    };
    img.src = card._roomUrl;
  };
  set(null);
  if (!key) { card._roomRequest = null; return; }
  const receive = (record) => {
    const request = card._roomRequest = {};
    if (record == null && (storage === "local" || legacy)) {
      roomFile(key).then((local) => { if (card._roomRequest === request) set(local); }).catch(() => {});
    } else set(record);
  };
  if (storage === "local") receive(null);
  else card._unwatchRoom = watchRoom(hass, vacuum, receive);
}

// The artist supplies only the empty room. Cover the viewport uniformly while
// keeping the marked wall/floor boundary just behind the live dock artwork.
function fitScene(img, W, H, feet, floor) {
  if (!img.naturalWidth || !img.naturalHeight) return;
  const seam = Math.max(0, Math.min(H, feet - H * .04));
  const ratio = img.naturalWidth / img.naturalHeight;
  const height = Math.max(W / ratio, seam / floor, (H - seam) / (1 - floor));
  Object.assign(img.style, { width: height * ratio + "px", height: height + "px",
    left: (W - height * ratio) * .38 + "px", top: seam - height * floor + "px" });
}

// The opening lives in image coordinates, independent of viewport and device.
function validBay(box) {
  return Array.isArray(box) && box.length === 4 && box.every(n => Number.isFinite(n) && n >= 0 && n <= 1)
    && box[2] - box[0] >= .01 && box[3] - box[1] >= .01;
}
function positionBay(el, [l, t, r, b]) {
  Object.assign(el.style, { left: l * 100 + "%", top: t * 100 + "%", width: (r - l) * 100 + "%", height: (b - t) * 100 + "%" });
}
function bayArtwork(el, cfg) {
  const img = el.querySelector("img");
  const url = cfg.station_image_away || X50_ART.away;
  if (img.getAttribute("src") === url) return;
  img.hidden = true;
  img.onload = () => { img.hidden = false; };
  img.src = url;
}

// Align the scene as one layer. Limit enlargement in portrait so the sides of
// the dock stay visible. Fade uncovered edges into the room's matte.
function fitBay(card, cx, cy, maxWidth, maxHeight) {
  const plane = card.$(".scene-plane"), img = card.$(".room-photo");
  const [l, t, r, b] = card._sceneBay;
  const W = card.$(".screen").clientWidth, H = card._H, aspect = img.naturalWidth / img.naturalHeight;
  const x = (l + r) / 2, y = t, bw = r - l, bh = b - t;
  const limit = Math.min(maxWidth * .90 / bw, maxHeight * .48 * aspect / bh);
  const w = Math.min(limit, Math.max(W, H * aspect, limit * .74)), h = w / aspect;
  // Prefer covering the viewport when the dock can remain close to the target.
  function offset(size, extent, target, tolerance) {
    const cover = Math.min(0, Math.max(size - extent, target));
    return extent >= size && Math.abs(cover - target) < tolerance ? cover : target;
  }
  const left = offset(W, w, cx - x * w, Math.min(W * .07, maxWidth * .31));
  const top = offset(H, h, cy - y * h, Math.min(H * .105, maxHeight * .33, Math.max(0, H - cy - maxHeight / 2 - card.$(".dock").offsetHeight - 115)));
  const fade = (space, edge) => space > 1 ? Math.max(0, Math.min(60, edge * .6)) + "px" : "0px";
  Object.assign(plane.style, { width: w + "px", height: h + "px", left: left + "px", top: top + "px",
    maskImage: `linear-gradient(to right,transparent,black ${fade(left, l*w)},black calc(100% - ${fade(W-left-w, (1-r)*w)}),transparent),
      linear-gradient(to bottom,transparent,black ${fade(top, (t-bh)*h)},black calc(100% - ${fade(H-top-h, (1-b)*h)}),transparent)` });
  return { centre: left + x * w, feet: top + b * h };
}

// Detect a long warm horizontal highlight with dark housing on both sides
// vertically. A candidate is only a suggestion; always allow manual framing.
function detectBay(img) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = canvas.width = Math.round(img.naturalWidth * scale);
  const h = canvas.height = Math.round(img.naturalHeight * scale);
  if (w < 80 || h < 60) return null;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const light = (x, y) => {
    const i = (y * w + x) * 4;
    return pixels[i] * .3 + pixels[i + 1] * .6 + pixels[i + 2] * .1;
  };
  const gap = Math.max(4, Math.round(w * .008));
  let best = null, score = 0;
  for (let y = Math.max(gap, Math.ceil(.12 * h)); y < Math.min(h - gap, .91 * h); y++) {
    let count = 0, lo = 0, hi = 0;
    for (let x = 0; x <= w; x++) {
      const i = (y * w + x) * 4;
      if (x < w && pixels[i] > 100 && pixels[i] > pixels[i + 2] + 24 && pixels[i + 1] > pixels[i + 2] + 6
          && light(x, y) > light(x, y - gap) + 31 && light(x, y) > light(x, y + gap) + 35) {
        if (!count) lo = x;
        hi = x;
        count++;
        continue;
      }
      if (!count || (x < w && x - hi <= gap * 4)) continue;
      const span = hi - lo + 1, coverage = count / span;
      count = 0;
      if (span < w * .08 || span > w * .6 || coverage < .54 || y < .31 * span || y + .34 * span >= h) continue;
      let dark = 0;
      for (let j = 0; j < 40; j++) {
        const col = lo + Math.floor(span * (.02 + j * .024));
        for (const step of [-.21, -.12, -.05, .05, .14, .23]) {
          if (light(col, y + Math.round(span * step)) < 85) dark++;
        }
      }
      const edge = [Math.round(lo - .1 * span), Math.round(hi + .1 * span)].some(col =>
        col >= 0 && col < w && [-.16, .11].some(step => light(col, y + Math.round(span * step)) > 60));
      const rank = dark / 240 * coverage * Math.sqrt(span / w);
      if (edge && dark > 210 && rank > score) {
        score = rank;
        best = [(lo + .04 * span) / w, (y + .024 * span) / h, (hi - .04 * span) / w, (y + .325 * span) / h];
      }
    }
  }
  return validBay(best) ? best : null;
}

// Drag the opening or one of its corners. Arrow keys move the focused handle.
function bindBayFrame(frame, get, update) {
  let drag;
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const change = ([l, t, r, b], corner, dx, dy) => {
    if (!corner) {
      dx = clamp(dx, -l, 1 - r);
      dy = clamp(dy, -t, 1 - b);
      update([l + dx, t + dy, r + dx, b + dy]);
    } else {
      if (corner[0] === "l") l = clamp(l + dx, 0, r - .02);
      else r = clamp(r + dx, l + .02, 1);
      if (corner[1] === "t") t = clamp(t + dy, 0, b - .02);
      else b = clamp(b + dy, t + .02, 1);
      update([l, t, r, b]);
    }
  };
  frame.onpointerdown = e => {
    if (drag || !get() || e.button !== 0) return;
    frame.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, corner: e.target.dataset.corner, box: get(), x: e.clientX, y: e.clientY };
  };
  frame.onlostpointercapture = () => { drag = null; };
  frame.onpointermove = e => {
    if (drag?.id !== e.pointerId || !get()) return;
    const rect = frame.parentElement.getBoundingClientRect();
    change(drag.box, drag.corner, (e.clientX - drag.x) / rect.width, (e.clientY - drag.y) / rect.height);
  };
  frame.onkeydown = e => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step || !get()) return;
    e.preventDefault();
    e.stopPropagation();
    const speed = e.shiftKey ? .01 : .001;
    change(get(), e.target.dataset.corner, step[0] * speed, step[1] * speed);
  };
}

const SCENE_STYLES = {
  natural: ["Natural", "Natürlich", "Soft natural daylight, faithful colours and realistic finishes."],
  premium: ["Premium", "Premium", "Editorial interior photography, soft warm overhead light, tactile detail and delicate reflections."],
  evening: ["Evening", "Abend", "Blue hour with warm indirect lighting, gentle shadows and clear floor detail."],
  minimal: ["Minimalist", "Minimalistisch", "Calm, minimal styling with restrained colours and very few objects."],
};
function sceneTasks(hass) {
  // AITaskEntityFeature.SUPPORT_ATTACHMENTS (2) and GENERATE_IMAGE (4).
  return Object.keys(hass?.states || {}).filter((id) => {
    const s = hass.states[id];
    return id.startsWith("ai_task.") && (s.attributes?.supported_features & 6) === 6 && s.state !== "unavailable";
  });
}
function sceneSlot(vacuum) { return "scene:" + vacuum; }

async function generateScene(hass, source, entity, style, current, onCleanupFailure, reference) {
  if (!hass.user?.is_admin || !sceneTasks(hass).includes(entity) || !current()) throw Error();
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  const folder = "media-source://media_source/local";
  const attachments = [];
  const uploaded = [];
  async function attach(file, suffix) {
    if (!current()) throw Error();
    const name = "mova-scene-" + id + suffix + ".jpg";
    const body = new FormData();
    body.append("media_content_id", folder);
    body.append("file", file, name);
    const upload = await hass.fetchWithAuth("/api/media_source/local_source/upload", { method: "POST", body });
    if (!upload.ok) throw Error();
    uploaded.push(name);
    const media = folder + "/" + name;
    if ((await upload.json()).media_content_id !== media || !current()) throw Error();
    attachments.push({ media_content_id: media, media_content_type: "image/jpeg" });
  }
  try {
    await attach(source, "");
    if (reference) await attach(reference, "-dock");
    const instructions = [
      "Edit the first interior photo into a realistic, tidy, wide landscape photograph for a dashboard.",
      "Preserve the same room, floor material, tile size, wall and architectural proportions.",
      "Use broad, centred overhead light. Remove loose cables, bags, packaging and clutter. No people, captions or graphics.",
      reference ? [
        "Use the second photo as a product reference for one black Dreame X50 Master station with its robot fully docked.",
        "Replace any existing robot and dock. Match the reference proportions, ribbing, thin horizontal gold strip and small blue LED.",
        "Show the entire unit at floor level, square to the camera, with no tilt. Keep the rectangular bay unobstructed.",
        "Centre it around 38% across the frame. Aim for 23% image width and put its bottom at 70% of the image height.",
        "Match light and focus across the room and product. Include soft wall shadows, contact at the base and subtle floor reflections."
      ].join(" ") : [
        "Keep shadows soft and directly beneath objects. Leave no shadow or reflection from the removed dock.",
        "Remove all robots, charging stations and bases. Leave an uninterrupted empty area across the left and centre of the wall and floor for a product added later.",
        "Use a low front-facing viewpoint. Keep the wall-floor seam horizontal, about 60 percent down the picture."
      ].join(" "),
      SCENE_STYLES[style][2],
    ].join(" ");
    const { response } = await hass.callWS({ type: "call_service", domain: "ai_task", service: "generate_image",
      return_response: true, service_data: { entity_id: entity, task_name: "mova_scene_" + id.slice(0, 8), instructions, attachments } });
    if (!current() || !response?.url?.startsWith("/ai_task/")) throw Error();
    const result = await hass.fetchWithAuth(response.url, { redirect: "error" });
    if (!result.ok) throw Error();
    return await result.blob();
  } finally {
    for (const name of uploaded) {
      try { await hass.callWS({ type: "media_source/local_source/remove", media_content_id: folder + "/" + name }); }
      catch { onCleanupFailure(name); }
    }
  }
}

// All provider interaction lives in this editor. Rendering a saved scene is offline.
function sceneControls(editor) {
  const box = document.createElement("details");
  box.className = "ai-scene";
  const hass = () => editor._form.hass;
  const vacuum = () => editor._data?.robot;
  const storage = () => roomStore(hass(), editor._config);
  const identity = () => JSON.stringify([roomKey(hass(), vacuum()), storage(), hass()?.language, hass()?.user?.is_admin]);
  let owner, session;
  box.cleanup = () => { session = owner = null; box.replaceChildren(); };
  box.refresh = () => {
    if (owner === identity()) return;
    box.cleanup();
    owner = identity();
    const de = /^de\b/i.test(hass()?.language || document.documentElement.lang);
    const t = (en, german) => de ? german : en;
    const title = document.createElement("summary");
    title.textContent = t("AI scene · Dynamic station", "KI-Szene · Dynamische Station");
    box.append(title);
    if (box.open) open();
  };
  box.ontoggle = () => { if (box.open && !session) open(); };
  function open() {
    const h = hass(), vac = vacuum(), store = storage();
    if (!roomKey(h, vac)) return;
    const token = session = {};
    const current = () => session === token && owner === identity() && editor.isConnected;
    const de = /^de\b/i.test(h.language || document.documentElement.lang);
    const t = (en, german) => de ? german : en;
    box.insertAdjacentHTML("beforeend", `<style>
      ${BAY_STYLE}
      .ai-scene .bay-frame{position:absolute;outline:2px solid #ffc775;cursor:move;touch-action:none;box-shadow:0 0 0 9999px #0005}
      .ai-scene button[data-corner]{position:absolute;width:15px;height:15px;border:1px solid #222;background:#fff2cf;cursor:nwse-resize;padding:0;touch-action:none;margin:0}
      .ai-scene button[data-corner]::after{content:"";position:absolute;inset:-6px}
      .ai-scene [data-corner^=l]{left:-7px}.ai-scene [data-corner^=r]{right:-7px}
      .ai-scene [data-corner$=t]{top:-7px}.ai-scene [data-corner$=b]{bottom:-7px}
      .ai-scene .reference img{max-height:100px;background:#8883}
      .ai-scene .preview{position:relative;margin:10px 0;overflow:hidden;border-radius:12px}
      .ai-scene .preview>img{display:block;max-width:none;width:100%;height:auto;max-height:none;margin:0}
      .ai-scene .preview i{position:absolute;left:0;right:0;border-top:2px dashed #fff;filter:drop-shadow(0 1px 2px #111)}
      .ai-scene label{display:block;margin:10px 0;line-height:1.45}
      .ai-scene select,.ai-scene input[type=range]{display:block;width:100%;margin-top:5px}
      .ai-scene select{padding:9px;font:inherit;border:1px solid var(--divider-color,#aaa);border-radius:8px;
        background:var(--card-background-color,#fff);color:var(--primary-text-color,#222)}
      .ai-scene button:disabled{opacity:.55;cursor:default}
      .ai-scene .primary{background:var(--primary-color,#1565c0);color:var(--text-primary-color,#fff)}
      .ai-scene .warn{overflow-wrap:anywhere;color:var(--error-color,#b53535)}
    </style>
    <label>${t("Scene type", "Szenentyp")}<select class="scene-kind">
      <option value="empty">${t("Empty room + station artwork", "Leerer Raum mit Stationsbild")}</option>
      <option value="x50">${t("X50 Master · Integrated station", "X50 Master · Integrierte Station")}</option>
    </select></label>
    <p class="bay-help" hidden>${t("Import a scene with a front-facing, docked X50 or generate one from a room photo and station reference.", "Szene mit frontalem, angedocktem X50 importieren oder aus Raumfoto und Stationsvorlage erzeugen.")}</p>
    <p class="empty-help">${t("Use an empty room. The card adds the dock, its shadow and the current robot state.", "Die Card ergänzt das leere Zimmer um Station, Schatten und aktuellen Roboterstatus.")}</p>
    <button type="button" class="import">${t("Import finished background", "Fertigen Hintergrund laden")}</button>
    <input hidden type="file" accept="image/jpeg,image/png,image/webp">
    <div class="generate">
      <p>${t("Or generate a background from a room photo.", "Oder aus einem Raumfoto einen Hintergrund erzeugen.")}</p>
      <button type="button" class="choose">${t("Choose source photo", "Ausgangsfoto wählen")}</button>
      <button type="button" class="saved">${t("Use saved room photo", "Gespeichertes Raumfoto nutzen")}</button>
      <img class="source" hidden alt="${t("Source photo", "Ausgangsfoto")}">
      <div class="reference" hidden>
        <p>${t("Use the X50 docked artwork or select a front view of the docked robot.", "X50-Stationsbild laden oder eine Frontalansicht mit angedocktem Roboter auswählen.")}</p>
        <button type="button" class="preset">${t("Load station image", "Stationsbild laden")}</button>
        <button type="button" class="choose-ref">${t("Choose reference", "Vorlage auswählen")}</button>
        <img hidden alt="${t("Station reference", "Stationsvorlage")}">
      </div>
      <label>${t("Image task", "Bilddienst")}<select class="task"></select></label>
      <label>${t("Style", "Stil")}<select class="style"></select></label>
      <label><input type="checkbox"> <span class="send"></span> ${t("Images may leave my network and incur charges. HA Media can be visible to other users and retains generated images.", "Bilder können das Netzwerk verlassen und Kosten verursachen. HA-Medien können für andere Nutzer sichtbar sein und enthalten auch erzeugte Bilder.")}</label>
      <button type="button" class="run" disabled>${t("Generate preview", "Vorschau erzeugen")}</button>
    </div>
    <p class="missing" hidden>${t("Generation needs an HA administrator and an AI task supporting image generation with attachments. You can still import a finished background.", "Zum Erzeugen brauchst du HA-Adminrechte und einen KI-Bilddienst mit Anhang-Unterstützung. Der Import funktioniert auch ohne KI.")}</p>
    <div class="result" hidden>
      <div class="preview"><img alt="${t("Background", "Hintergrund")}"><i></i>
        <div hidden class="x50-bay"><img alt="" hidden></div>
        <div hidden class="bay-frame" tabindex="0" role="group" aria-label="${t("Move opening", "Öffnung verschieben")}">
          ${["lt", "rt", "lb", "rb"].map((corner, i) => `<button type="button" data-corner="${corner}" aria-label="${t("Resize corner", "Ecke verschieben")} ${i+1}"></button>`).join("")}
        </div>
      </div>
      <div hidden class="bay-tools">
        <p>${t("Frame only the inside of the bay below the gold strip. Drag the frame or corners, or focus them and use arrow keys.", "Nur den Innenraum unter der Goldleiste einrahmen. Rahmen oder Ecken ziehen oder mit den Pfeiltasten verschieben.")}</p>
        <button type="button" class="away-test"></button>
        <button type="button" class="detect">${t("Detect again", "Neu erkennen")}</button>
        <button type="button" class="manual">${t("Set frame manually", "Rahmen manuell setzen")}</button>
      </div>
      <label class="floor-line">${t("Move the line to the bottom of the wall.", "Linie an die Unterkante der Wand schieben.")}<input type="range" min="15" max="90" value="60"></label>
      <button type="button" class="apply primary">${t("Apply scene", "Szene übernehmen")}</button>
      <button type="button" class="discard">${t("Discard preview", "Vorschau verwerfen")}</button>
    </div>
    <button type="button" class="remove" hidden>${t("Delete saved scene", "Gespeicherte Szene löschen")}</button>
    <output aria-live="polite"></output><p class="warn" role="alert"></p>`);
    const q = (selector) => box.querySelector(selector);
    const task = q(".task"), style = q(".style"), consent = q("[type=checkbox]"), file = q("[type=file]");
    const line = q("[type=range]"), status = q("output"), result = q(".result");
    const slot = sceneSlot(vac);
    const tasks = sceneTasks(h);
    q(".generate").hidden = !h.user.is_admin || !tasks.length;
    q(".missing").hidden = !q(".generate").hidden;
    for (const id of tasks) task.add(new Option(h.states[id].attributes.friendly_name || id, id));
    for (const [id, labels] of Object.entries(SCENE_STYLES)) style.add(new Option(labels[de ? 1 : 0], id));
    style.value = "premium";
    let source, candidate, importing, busy = false, existing;
    const mode = q(".scene-kind"), base = q(".preview img"), frame = q(".bay-frame");
    const integrated = () => mode.value === "x50";
    let bay, reference;
    const enable = () => {
      q(".run").disabled = busy || !consent.checked || !source || !task.value || (integrated() && !reference);
      q(".away-test").disabled = busy || !bay;
      q(".apply").disabled = busy || !candidate || (integrated() && !validBay(bay));
    };
    const reset = () => { consent.checked = false; enable(); };
    consent.onchange = enable;
    task.onchange = style.onchange = reset;
    const mark = () => { q(".preview i").style.top = line.value + "%"; };
    line.oninput = mark;
    const showBay = (rect, away = false) => {
      bay = rect;
      frame.hidden = !rect || away;
      q(".x50-bay").hidden = !rect || !away;
      q(".away-test").textContent = away ? t("Adjust opening", "Öffnung anpassen") : t("Preview away", "Unterwegs anzeigen");
      if (rect) {
        positionBay(frame, rect);
        positionBay(q(".x50-bay"), rect);
        bayArtwork(q(".x50-bay"), editor._config);
      }
      enable();
    };
    bindBayFrame(frame, () => !busy && bay, rect => showBay(rect));
    const detect = () => {
      let rect;
      try { rect = detectBay(base); } catch { /* manual placement remains available */ }
      showBay(rect);
      status.textContent = rect ? t("Check the frame inside the opening and preview both states.", "Rahmen in der Öffnung und beide Zustände prüfen.")
        : t("Opening not found. Set the frame manually if a docked X50 is visible.", "Öffnung nicht erkannt. Bei sichtbarem X50 mit Roboter den Rahmen manuell setzen.");
    };
    q(".detect").onclick = detect;
    q(".manual").onclick = () => showBay([.28, .55, .48, .69]);
    q(".away-test").onclick = () => showBay(bay, q(".x50-bay").hidden);
    const preview = (jpeg, floor = .60, rect) => {
      candidate = jpeg;
      result.hidden = !jpeg;
      base.onload = null;
      showBay(null);
      if (jpeg) {
        if (integrated()) {
          if (validBay(rect)) showBay(rect);
          else base.onload = () => { if (current() && integrated() && jpeg === candidate) detect(); };
        }
        base.src = jpeg;
      } else base.removeAttribute("src");
      line.value = Math.round(floor * 100);
      mark();
    };
    const setMode = x50 => {
      mode.value = x50 ? "x50" : "empty";
      q(".empty-help").hidden = q(".floor-line").hidden = q(".preview i").hidden = x50;
      q(".bay-tools").hidden = q(".reference").hidden = q(".bay-help").hidden = !x50;
      q(".send").textContent = x50
        ? t("Send the room and station pictures via HA Media to the selected provider.", "Raum- und Stationsbild über HA-Medien an den gewählten Anbieter senden.")
        : t("Send the room photo via HA Media to the selected provider.", "Raumfoto über HA-Medien an den gewählten Anbieter senden.");
      reset();
    };
    mode.onchange = () => {
      setMode(integrated());
      preview(null);
      status.textContent = "";
    };
    setMode(false);
    const load = async (id) => store === "local" ? roomFile(roomKey(h, id)) :
      (await h.callWS({ type: "frontend/get_user_data", key: roomSlot(id) })).value;
    const read = async (record) => {
      if (record?.jpeg?.startsWith("data:image/jpeg;base64,")) return record.jpeg;
      return roomJPEG(record?.file || record);
    };
    const blob = (jpeg) => new Blob([Uint8Array.from(atob(jpeg.split(",")[1]), c => c.charCodeAt(0))], { type: "image/jpeg" });
    async function run(work, info, failure) {
      if (busy || !current()) return;
      busy = true;
      status.textContent = info;
      const fields = box.querySelectorAll("button,input,select");
      fields.forEach(el => { el.disabled = true; });
      try { await work(); }
      catch (err) {
        if (current()) status.textContent = typeof failure === "function" ? failure(err) : failure;
      }
      finally {
        if (current()) { busy = false; fields.forEach(el => { el.disabled = false; }); reset(); }
      }
    }
    const choose = (ready) => { importing = ready; file.click(); };
    q(".import").onclick = () => choose(true);
    q(".choose").onclick = () => choose(false);
    q(".choose-ref").onclick = () => choose("reference");
    const selectReference = jpeg => {
      reference = blob(jpeg);
      q(".reference img").src = jpeg;
      q(".reference img").hidden = false;
      reset();
    };
    q(".preset").onclick = () => run(async () => {
      const url = new URL(editor._config.station_image || X50_ART.docked, document.baseURI);
      if (url.origin !== location.origin) throw Error();
      const response = await fetch(url, { mode: "same-origin", redirect: "error" });
      if (!response.ok) throw Error();
      const jpeg = await roomJPEG(await response.blob(), true);
      if (current()) selectReference(jpeg);
    }, "", t("Cannot load a local station image. Choose a reference file.", "Lokales Stationsbild nicht verfügbar. Bitte Vorlage auswählen."));
    const selectSource = (jpeg) => {
      source = blob(jpeg);
      q(".source").src = jpeg;
      q(".source").hidden = false;
      reset();
    };
    file.onchange = () => {
      const picked = file.files[0]; file.value = "";
      if (picked) run(async () => {
        const jpeg = await roomJPEG(picked, importing === "reference");
        if (!current()) return;
        if (importing === "reference") selectReference(jpeg);
        else if (importing) preview(jpeg);
        else selectSource(jpeg);
      }, "", t("Cannot read this picture.", "Das Bild lässt sich nicht lesen."));
    };
    q(".saved").onclick = () => run(async () => {
      const jpeg = await read(await load(vac));
      if (current()) selectSource(jpeg);
    }, "", t("No room photo found in this storage.", "Kein Raumfoto in diesem Speicher gefunden."));
    q(".run").onclick = () => {
      if (!consent.checked || !source || !task.value || (integrated() && !reference)) return;
      run(async () => {
        const image = await generateScene(h, source, task.value, style.value, current, name => {
          if (current()) q(".warn").textContent += " " + t("Remove the temporary photo from HA Media manually. ", "Temporäres Foto in HA-Medien bitte manuell löschen. ") + name;
        }, integrated() ? reference : null);
        if (!current()) return;
        const jpeg = await roomJPEG(image);
        if (current()) { preview(jpeg); if (!integrated()) status.textContent = t("Preview only. Check for an empty floor.", "Vorschau. Prüfe, ob der Boden frei ist."); }
      }, t("Generating…", "Wird erzeugt…"), (err) => {
        // Match HA's provider errors without exposing raw messages or signed media URLs.
        const message = err?.message || "";
        if (message === "Insufficient funds for OpenAI" || err?.code === "credit_balance_exhausted") {
          return t("No OpenAI API credits. Check billing for the organization that owns the HA API key.",
            "Kein OpenAI-API-Guthaben. Prüfe die Abrechnung der Organisation, zu der der HA-API-Schlüssel gehört.");
        }
        if (message === "Rate limited or insufficient funds" || err?.code === "insufficient_quota") {
          return t("OpenAI request limit or credit limit reached. Check API usage and billing.",
            "OpenAI-Anfragelimit erreicht oder Guthaben erschöpft. Prüfe API-Nutzung und Abrechnung.");
        }
        return t("Generation failed. Check HA Media and the image task.", "Erzeugen fehlgeschlagen. HA-Medien und Bilddienst prüfen.");
      });
    };
    const restore = () => {
      setMode(validBay(existing?.bay));
      preview(existing?.jpeg, existing?.floor, existing?.bay);
      status.textContent = "";
    };
    q(".discard").onclick = restore;
    const save = (remove) => run(async () => {
      const floor = Number(line.value) / 100;
      if (!remove && (!candidate || (integrated() && !validBay(bay)))) throw Error();
      const image = remove ? null : (store === "ha" ? candidate : blob(candidate));
      const opening = integrated() ? bay : null;
      await saveRoom(h, slot, store, image, "always", current, floor, opening);
      if (!current()) return;
      existing = remove ? null : { jpeg: candidate, floor, bay: opening };
      q(".remove").hidden = !existing;
      restore();
      const display = roomMode(editor._config);
      if (!remove && display !== "scene") editor._emit({ ...editor._config, room_photo: "scene" });
      if (remove && display === "scene") editor._emit({ ...editor._config, room_photo: "off" });
      status.textContent = !remove && display === "scene"
        ? t("Scene saved. No dashboard changes needed.", "Szene gespeichert. Kein weiteres Speichern nötig.")
        : t("Storage updated. Save any changed dashboard settings.", "Speicher aktualisiert. Geänderte Karteneinstellungen bitte speichern.");
    }, "", t("Could not save this scene.", "Szene konnte nicht gespeichert werden."));
    q(".apply").onclick = () => save(false);
    q(".remove").onclick = () => save(true);
    run(async () => {
      const record = await load(slot);
      if (!record || record.removed) return;
      const jpeg = await read(record);
      if (current()) { existing = { jpeg, floor: record.floor, bay: record.bay }; q(".remove").hidden = false; restore(); }
    }, "", t("Cannot load the saved scene.", "Gespeicherte Szene nicht verfügbar."));
  }
  return box;
}

function roomControls(editor) {
  const box = document.createElement("details");
  box.innerHTML = `<style>
    details{margin-top:16px;color:var(--primary-text-color);font-size:14px}
    summary{cursor:pointer;font-weight:500;padding:12px 0}
    p{color:var(--secondary-text-color);line-height:1.45;margin:4px 0 12px}
    img{max-width:100%;max-height:160px;border-radius:12px;margin:0 0 12px;display:block}
    [hidden]{display:none}
    button{color:var(--primary-color);background:none;border:1px solid var(--divider-color,#aaa);border-radius:18px;padding:8px 14px;cursor:pointer;font:inherit;margin:0 6px 6px 0}
    output{display:block;margin-top:8px}
    </style><summary></summary><p></p><img hidden alt=""><input hidden type="file" accept="image/png,image/jpeg,image/webp">
    <button type="button"></button><button type="button" hidden></button><button type="button" hidden></button><output aria-live="polite"></output>`;
  const input = box.querySelector("input"), preview = box.querySelector("img"), out = box.querySelector("output");
  const [pick, copy, clear] = box.querySelectorAll("button");
  let de, active, local, saved, src, reading, removed, busy = false;
  const t = (en, german) => de ? german : en;
  const context = () => {
    const hass = editor._form.hass, vacuum = editor._data?.robot, key = roomKey(hass, vacuum);
    return key ? { hass, vacuum, key, storage: roomStore(hass, editor._config) } : null;
  };
  const display = (record) => {
    if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
    src = roomSource(record);
    preview.hidden = !src;
    if (src) preview.src = src;
    else preview.removeAttribute("src");
  };
  const render = () => {
    const ha = active?.storage === "ha";
    pick.textContent = t("Choose photo", "Foto auswählen");
    copy.textContent = saved ? t("Replace HA photo with browser photo", "HA-Foto durch Browserfoto ersetzen") : t("Copy browser photo to Home Assistant", "Browserfoto in Home Assistant übernehmen");
    clear.textContent = ha ? t("Remove from HA", "Aus HA entfernen") : t("Remove locally", "Lokal entfernen");
    copy.hidden = !local || !active?.hass.callWS;
    clear.hidden = !(ha ? saved : local);
    box.querySelector("p").textContent = ha
      ? t("Updates the photo immediately on all devices using your HA account. Save the dashboard for display settings.", "Ändert das Foto sofort auf allen Geräten mit deinem HA-Konto. Die Anzeigeeinstellungen übernimmst du mit Speichern.")
      : t("New files stay in this browser. You can copy a browser photo to your HA account.", "Neue Dateien bleiben in diesem Browser. Du kannst dein Browserfoto in dein HA-Konto kopieren.");
    for (const b of [pick, copy, clear]) b.disabled = busy || !active;
    display(ha ? saved || (editor._config?.room_photo_storage || removed ? null : local) : local);
  };
  const reload = async (force = false) => {
    const ctx = context();
    if (!force && ctx?.key === active?.key && ctx?.storage === active?.storage) return;
    reading = {};
    const token = reading;
    active = ctx; local = saved = null; removed = false; out.textContent = "";
    render();
    if (!ctx || !box.open) return;
    const [browser, remote] = await Promise.allSettled([
      roomFile(ctx.key), ctx.storage === "ha" ? ctx.hass.callWS({ type: "frontend/get_user_data", key: roomSlot(ctx.vacuum) }) : null,
    ]);
    if (reading !== token) return;
    local = browser.value;
    const record = remote.value?.value;
    saved = record?.jpeg ? record : null;
    removed = record?.removed;
    render();
    if (remote.status === "rejected") out.textContent = t("Could not load the HA photo.", "HA-Foto konnte nicht geladen werden.");
    else if (!saved && local && ctx.storage === "ha") out.textContent = t("Browser photo available. Copy it to sync devices.", "Browserfoto vorhanden. Zum Synchronisieren in Home Assistant übernehmen.");
  };
  const change = async (file, migrate = false) => {
    const ctx = context();
    if (!ctx || busy || file === undefined) return;
    const storage = migrate ? "ha" : ctx.storage;
    const current = () => editor.isConnected && ctx.key === context()?.key && ctx.storage === context()?.storage;
    const mode = roomMode(editor._config);
    const show = mode === "away" || (migrate && mode === "drive" && local?.show === "away") ? "away" : "always";
    busy = true; reading = null; render();
    out.textContent = t("Saving…", "Wird gespeichert…");
    try {
      await saveRoom(ctx.hass, ctx.vacuum, storage, file, show, current);
      if (!current()) return;
      const config = editor._config;
      const changed = file && (config.room_photo_storage !== storage || config.room_photo !== show);
      if (changed) editor._emit({ ...config, room_photo_storage: storage, room_photo: show });
      await reload(true);
      if (context()?.key !== ctx.key) return;
      out.textContent = !file ? t("Photo removed.", "Foto entfernt.") :
        (storage === "ha" ? t("Photo saved in Home Assistant.", "Foto in Home Assistant gespeichert.") : t("Photo saved locally.", "Foto lokal gespeichert.")) +
        (changed ? t(" Save the dashboard settings.", " Bitte die Karteneinstellungen speichern.") : t(" No dashboard changes needed.", " Keine weitere Änderung am Dashboard nötig."));
    } catch {
      if (current()) out.textContent = storage === "ha" ? t("Could not save to HA. Check the image and connection.", "Speichern in HA fehlgeschlagen. Bild und Verbindung prüfen.") : t("Image or browser storage unavailable.", "Bild oder Browserspeicher nicht verfügbar.");
    } finally { input.value = ""; busy = false; render(); }
  };
  pick.onclick = () => input.click();
  input.onchange = () => change(input.files[0]);
  copy.onclick = () => change(local?.file || local, true);
  clear.onclick = () => change(null);
  box.ontoggle = () => reload(true);
  box.refresh = () => reload();
  box.cleanup = () => { reading = null; active = local = saved = null; display(null); };
  box.translateLabels = (german) => {
    de = german;
    box.querySelector("summary").textContent = t("Room photo · Import and preview", "Raumfoto · Import und Vorschau");
    render();
  };
  return box;
}

class MovaGlassEditor extends HTMLElement {
  constructor() {
    super();
    this._form = document.createElement("ha-form");
    this._photos = roomControls(this);
    this._scenes = sceneControls(this);
    this.attachShadow({ mode: "open" }).append(this._form, this._photos, this._scenes);
    this._form.addEventListener("value-changed", (ev) => {
      ev.stopPropagation();
      const values = ev.detail.value, prev = this._data, next = { ...this._config };
      // Only write changed fields. A styling change must never rebuild a manual
      // plan, discard overrides, or pin an automatically resolved camera.
      for (const key of ["theme", "floor_style", "room_photo", "room_photo_storage", "station_profile", "water_supply", "station_placement", "camera_entity", "station_image", "station_image_away", "height", "floor_name", "entity_prefix"]) {
        if (values[key] === prev[key]) continue;
        if (values[key]) next[key] = values[key];
        else delete next[key];
      }
      const robot = values.robot;
      if (robot !== prev.robot) {
        if (!/^vacuum\.[a-z0-9_]+$/.test(robot)) { this._form.data = { ...prev }; return; }
        next.entity_prefix = robot.slice(7);
        if (next.entities?.[""]) {
          next.entities = { ...next.entities };
          delete next.entities[""];
          if (!Object.keys(next.entities).length) delete next.entities;
        }
        if (!next.camera_entity || next.camera_entity === `camera.${prev.entity_prefix}_realtime` || next.camera_entity === `camera.${prev.entity_prefix}`) {
          delete next.camera_entity;
          const states = this._form.hass?.states || {}, p = next.entity_prefix;
          if (!states[`camera.${p}_realtime`] && states[`camera.${p}`]) next.camera_entity = `camera.${p}`;
        }
      } else if (values.entity_prefix !== prev.entity_prefix && robot) {
        // A renamed vacuum may no longer share its sensor prefix.
        next.entities = { ...next.entities, "": robot };
      }
      this._emit(next);
    });
  }
  _emit(next) {
    this.setConfig(next);
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }
  connectedCallback() { this._photos.refresh(); this._scenes.refresh(); }
  disconnectedCallback() { this._photos.cleanup(); this._scenes.cleanup(); }
  set hass(hass) {
    this._form.hass = hass;
    this._photos.refresh(); this._scenes.refresh();
    const language = hass?.language || document.documentElement.lang || "en";
    if (language === this._language) return;
    this._language = language;
    Object.assign(this._form, glassForm(language, true));
    this._photos.translateLabels(/^de\b/i.test(language));
  }
  setConfig(config) {
    this._config = config;
    const p = config.entity_prefix || "mova_v50";
    this._data = { ...config, robot: config.entities?.[""] || `vacuum.${p}`, entity_prefix: p,
      room_photo: roomMode(config), room_photo_storage: config.room_photo_storage || "ha", station_profile: config.station_profile || "auto", water_supply: config.water_supply || "auto",
      station_placement: config.station_placement || "auto", theme: config.theme || "auto", floor_style: config.floor_style || "wood" };
    this._form.data = this._data;
    this._photos.refresh(); this._scenes.refresh();
  }
}

class MovaGlassCard extends HTMLElement {
  static getStubConfig(hass, entities) { return glassDefaults(hass, entities); }
  static getConfigElement() {
    if (customElements.get("ha-form")) return document.createElement("mova-glass-card-editor");
    // On frontends that lazy-load ha-form, let HA load and render the schema.
    return undefined;
  }
  static getConfigForm() { return glassForm(document.documentElement.lang, false); }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: "full", rows: 12 }; }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("mova-glass-card: config missing");
    const p = config.entity_prefix || "mova_v50";
    const id = (d, s) => (config.entities && config.entities[s]) || `${d}.${p}${s ? "_" + s : ""}`;
    if (this._root && this._e && (this._e.vac !== id("vacuum", "") || this._e.camera !== (config.camera_entity || `camera.${p}_realtime`))) this._stopVideo();
    this._cfg = config;
    this._e = {
      vac: id("vacuum", ""), state: id("sensor", "state"), battery: id("sensor", "battery_level"), error: id("sensor", "error"), problem: id("binary_sensor", "problem"),
      wash: id("sensor", "self_wash_base_status"), autoEmpty: id("sensor", "auto_empty_status"), room: id("sensor", "current_room"),
      progress: id("sensor", "cleaning_progress"), area: id("sensor", "cleaned_area"), time: id("sensor", "cleaning_time"), dryProg: id("sensor", "drying_progress"),
      history: id("sensor", "cleaning_history"), map: id("camera", "map"), mode: id("select", "cleaning_mode"), suction: id("select", "suction_level"),
      btnWash: id("button", "self_clean"), btnDry: id("button", "manual_drying"), btnEmpty: id("button", "start_auto_empty"),
      volume: id("number", "volume"), dnd: id("switch", "dnd"), dndStart: id("text", "dnd_start"), dndEnd: id("text", "dnd_end"),
      shortcuts: id("sensor", "shortcuts"), schedules: id("sensor", "schedules"), maint: id("binary_sensor", "maintenance"), mop_pad: id("sensor", "mop_pad"),
      camera: config.camera_entity || `camera.${p}_realtime`,
    };
    Object.keys(TANKS).forEach((k) => { if (k !== "mop_pad") this._e[k] = id("sensor", k); });
    WASH.forEach(([k, d]) => { this._e[k] = id(d, k); });
    CARE.forEach(([k]) => { this._e[k + "_rst"] = id("button", `reset_${k.replace("_dirty", "")}`); this._e[k] = id("sensor", `${k}_left`); this._e[k + "_h"] = id("sensor", `${k}_time_left`); });
    // every floor the card has a plan of, the plan: one first, then those _loadFloors() adds; _M is the floor on screen, _robM() the one the robot is on
    const own = buildModel(config), more = (Array.isArray(config.floors) ? config.floors : []).filter((f) => f && f.plan).map((f) => ({ M: buildModel(f), name: f.name, cfg: f }));
    this._F = own ? [{ M: own, name: config.floor_name, cfg: config }, ...more].filter((f) => f.M).map((f) => ({ M: f.M, name: f.name || `Map ${f.M.map_id}`, gen: !f.name, cfg: f.cfg })) : []; // gen: the robot's own name for it is better
    this._Fc = this._F; this._flKey = null; this._flT = 0; clearTimeout(this._flW); this._flW = null; this._saved = null; this._M = own; this._zKey = null; this._fl = null;
    this._planKey = null; this._sel = []; this._zone = null;
    this._master = x50Master(this._hass, this._e.vac);
    stationArtwork(this);
    if (this._root) this._full();
  }

  set hass(h) {
    if (this._root && this._hass?.user?.id !== h?.user?.id) this._stopVideo();
    this._hass = h;
    if (!this._cfg) return;
    const master = x50Master(h, this._e.vac);
    if (this._master !== master) {
      this._master = master;
      stationArtwork(this);
      if (this._root) this._full();
    }
    if (!this._root) return;
    refreshRoom(this);
    const used = Object.values(this._e).map((k) => h && h.states && h.states[k]);
    const dark = !!(h && h.themes && h.themes.darkMode);
    if (this._used && used.every((s, i) => s === this._used[i]) && dark === this._dark) return; // nothing this card shows changed
    this._used = used; this._dark = dark;
    this._update();
  }
  get hass() { return this._hass; }

  connectedCallback() {
    if (!this._root) this._build();
    this._onRoom = (ev) => { if (ev.detail.key === this._roomKey && ev.detail.storage === this._roomStore) refreshRoom(this, true); };
    roomChanges.addEventListener("change", this._onRoom);
    this._ro = new ResizeObserver(() => { cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => this._full()); });
    this._ro.observe(this);
    this._onVis = () => { if (document.hidden) { this._joyEnd(); this._stopVideo(); } };
    document.addEventListener("visibilitychange", this._onVis);
    this._onWin = () => this._full(); // iPhone toolbars show and hide without resizing the card's box
    window.addEventListener("resize", this._onWin);
    if (this._cfg) this._full();
  }
  disconnectedCallback() {
    roomChanges.removeEventListener("change", this._onRoom);
    refreshRoom(this, true);
    if (this._ro) this._ro.disconnect(); (this._rechk || []).forEach(clearTimeout);
    document.removeEventListener("visibilitychange", this._onVis);
    window.removeEventListener("resize", this._onWin);
    this._joyEnd(); this._stopVideo();
    clearTimeout(this._pendT);
  }

  // ---------- helpers ----------
  $(s) { return this._root.querySelector(s); }
  $$(s) { return [...this._root.querySelectorAll(s)]; }
  st(k) { const s = this._hass && this._hass.states && this._hass.states[this._e[k] || k]; return s || null; }
  sv(k) { const s = this.st(k); return s ? s.state : undefined; }
  ok(k) { return !BAD.has(this.sv(k)); }
  num(k) { const v = parseFloat(this.sv(k)); return Number.isFinite(v) ? v : null; }
  attr(k, a) { const s = this.st(k); return s && s.attributes ? s.attributes[a] : undefined; }
  _floorOf(id) { return id == null ? null : (this._F || []).find((f) => String(f.M.map_id) === String(id)) || null; }
  _robM() { const f = this._floorOf(this.attr("map", "map_id")) || (this._F || [])[0]; return f ? f.M : null; } // room ids mean something on the robot's own floor only
  roomName(id, fallback) { const M = this._robM(), r = M && M.rooms.find((x) => x.id === +id); if (r) return r.name; const n = this._cfg.room_names || {}; return n[id] || n[String(id)] || nice(fallback || (id != null ? `Room ${id}` : "")); }
  get online() { return this.ok("vac"); }
  call(pk, domain, service, data, target) {
    if (!this._hass || !this.online || (pk && this._pend[pk])) return false; // a second tap while sending is ignored
    if (pk) { this._pend[pk] = { t: Date.now() + 5000, used: this._used }; this._schedulePend(); }
    try { this._hass.callService(domain, service, data, target); } catch (e) { console.warn("mova-glass-card:", e); }
    this._update();
    return true;
  }
  _schedulePend() {
    clearTimeout(this._pendT);
    const keys = Object.keys(this._pend); if (!keys.length || document.hidden) return;
    const next = Math.min(...keys.map((k) => this._pend[k].t)) - Date.now();
    this._pendT = setTimeout(() => { const now = Date.now(); Object.keys(this._pend).forEach((k) => { if (this._pend[k].t <= now) delete this._pend[k]; }); this._update(); this._schedulePend(); }, Math.max(50, next));
  }

  _build() {
    this._root = this.attachShadow({ mode: "open" });
    this._root.innerHTML = `<style>${STYLE}</style>${HTML}`;
    this._pend = {}; this._tab = "map"; this._ptab = "clean"; this._speed = "slow"; this._trail = [];
    const scr = this.$(".screen");
    // lens refraction needs SVG references inside backdrop-filter: only Chromium has them
    if (window.CSS && CSS.supports("backdrop-filter", "url(#a) blur(1px)") && !/Apple/.test(navigator.vendor || "")) {
      scr.classList.add("fx");
      this.$$("feImage.lm").forEach((e) => e.setAttribute("href", lensMap(+e.dataset.band)));
    }
    scr.addEventListener("click", (ev) => this._click(ev));
    scr.addEventListener("change", (ev) => { const el = ev.target; if (el && el.closest && el.closest(".sk")) this._skChange(el); });
    this.$$(".ptabs button").forEach((b) => b.addEventListener("click", () => this._setTab(b.dataset.tab)));
    this.$$(".tabbar .tab").forEach((b) => b.addEventListener("click", () => this._setPtab(b.dataset.ptab)));
    this.$$(".pane").forEach((p) => p.addEventListener("scroll", () => this._fade(p), { passive: true }));
    this.$$(".seg.speed button").forEach((b) => b.addEventListener("click", () => { this._speed = b.dataset.speed; this.$$(".seg.speed button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }); this._seat(); }));
    this._bindSlider(); this._bindPlan(); this._bindJoy();
    this.$(".hist").addEventListener("change", (ev) => this._pickTrack(ev.target.value));
    this.$(".washset").addEventListener("change", (ev) => this._setWash(ev.target.dataset.k, ev.target.value));
    const vin = this.$(".volpop input");
    vin.addEventListener("input", () => { this.$(".volpop b").textContent = vin.value; });
    vin.addEventListener("change", () => this.call("vol", "number", "set_value", { value: +vin.value }, { entity_id: this._e.volume }));
    if (this._cfg && this._stationKey) this._update();
    else stationImages().then(() => this._update());
  }

  // ---------- layout: the card's own size decides wide, mid (two-row dock) or phone ----------
  // A foldable being opened or closed: iOS can report the old window (or side inset) for a moment, and send no event when it settles.
  _recheck() {
    const now = () => { const s = this._sap && getComputedStyle(this._sap); return [window.innerWidth, window.innerHeight, s && s.paddingLeft, s && s.paddingRight].join(); }, was = now();
    (this._rechk || []).forEach(clearTimeout);
    this._rechk = [250, 800, 2000, 4000].map((ms) => setTimeout(() => { if (this.isConnected && now() !== was) this._full(); }, ms));
  }
  _full() {
    if (!this._root || !this._cfg) return;
    const scr = this.$(".screen");
    scr.classList.toggle("custom-station", this._stationPics !== STATION);
    refreshRoom(this);
    if (this._cfg.height) scr.style.height = this._cfg.height;
    // dvh: on iPhone 100vh reaches behind the browser's toolbar and hides the tab bar
    else if (this.getBoundingClientRect().height < 300) scr.style.height = `calc(${window.CSS && CSS.supports("height", "100dvh") ? "100dvh" : "100vh"} - var(--header-height, 56px) - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))`;
    else {
      // HA gives a panel view 100vh: on iPhone that reaches behind the browser's toolbar and hides the tab bar.
      // Keep the screen inside the visible viewport (innerHeight follows the toolbars).
      const r = this.getBoundingClientRect(), vis = Math.floor(window.innerHeight - r.top);
      scr.style.height = r.bottom > window.innerHeight + 1 && vis >= 300 ? vis + "px" : "";
    }
    // iPhone Duo held sideways: iOS keeps a clock column on one side. When the page around the card does not keep it free (kiosk
    // dashboards zero HA's own inset), the card does: the floor still fills it, the content layer (.first) stops before it.
    if (!this._sap || !this._sap.isConnected) { this._sap = document.createElement("i"); this._sap.style.cssText = "position:absolute;width:0;height:0;visibility:hidden;pointer-events:none;padding:0 var(--ihg-sa-r,env(safe-area-inset-right,0px)) 0 var(--ihg-sa-l,env(safe-area-inset-left,0px))"; scr.appendChild(this._sap); }
    const sc = getComputedStyle(this._sap), br = this.getBoundingClientRect(); this._recheck();
    scr.style.setProperty("--sar", Math.max(0, Math.round(parseFloat(sc.paddingRight) - Math.max(0, (window.innerWidth - br.right)))) + "px");
    scr.style.setProperty("--sal", Math.max(0, Math.round(parseFloat(sc.paddingLeft) - Math.max(0, br.left))) + "px");
    scr.classList.toggle("cover", (parseFloat(scr.style.getPropertyValue("--sar")) >= 40 && scr.clientWidth < 600 || scr.clientWidth >= 600 && scr.clientWidth < 760 && scr.clientHeight >= 860 && scr.clientHeight <= 1080) && scr.clientHeight > scr.clientWidth); // also the open Duo held upright (≈669×951): the same big-station layout // before measuring: .first takes the full width there
    const W = this.$(".first").clientWidth, H = scr.clientHeight; if (!W || !H) return;
    const phone = scr.classList.contains("cover") || Math.min(W, H) < 600 && (W < 900 || (W < 1000 && H <= 520)), mid = !phone && W < 1200, compact = !phone && W < 1000 && H >= 600; // compact: iPhone Duo open screen
    scr.classList.toggle("phone", phone); scr.classList.toggle("narrow", W < 420); scr.classList.toggle("mid", mid); scr.classList.toggle("wide", !phone && !mid);
    scr.classList.toggle("land", phone && W > H && H <= 520); scr.classList.toggle("low", phone && W > H && H < 460); // low: iPhone on its side
    scr.classList.toggle("compact", compact); scr.classList.toggle("tall", compact && H > W);
    this._W = W; this._H = H; this._phone = phone; this._tall = compact && H > W;
    this.$(".main").style.top = ""; // set by the portrait layout; cleared before the plan is drawn for the new size
    this._applyTabs();
    this._update(true);
    this._layout();
    this._update(true); // positions of labels and callout depend on the layout
  }

  _layout() {
    const scr = this.$(".screen"), W = this._W, H = this._H, phone = this._phone;
    const mach = this.$(".machine"), sa = this.$(".stacts"), gd = this.$(".ground"), main = this.$(".main"), dock = this.$(".dock");
    const ratio = this._sceneBay ? .6 : this._stationRatio || 1085 / 900;
    let mw, mx, my;
    if (this._tall) { // portrait: station top right under the title, its buttons on the same floor line at the left, panel full width below
      const st = this.$(".state"), h1 = st.querySelector("h1");
      mw = Math.min(165, W * .25); mx = W - 32 - mw / 2; my = st.offsetTop + h1.offsetTop + h1.offsetHeight + 14;
      st.style.maxWidth = (mx - mw / 2 - 56) + "px";
      main.style.left = ""; main.style.bottom = (dock.offsetHeight + 34) + "px"; main.style.top = Math.round(my + mw * ratio * .985 + 30) + "px";
    } else if (!phone) {
      const cmp = scr.classList.contains("compact"); // Duo open on its side: a wider left column for a bigger station (0.1.17)
      const mainL = Math.round(W >= 1200 ? Math.max(W * .506, W - 760) : W * (cmp ? .5 : .47));
      main.style.left = mainL + "px"; main.style.bottom = (dock.offsetHeight + 38) + "px";
      this.$(".state").style.maxWidth = (mainL - 60) + "px"; // before measuring it: the subtitle wraps on the Duo
      const dockTop = H - 20 - dock.offsetHeight, stateBottom = this.$(".state").offsetTop + this.$(".state").offsetHeight;
      const top = stateBottom + (cmp ? 4 : 28), feetMax = dockTop - (cmp ? 10 + 40 + 8 : 24 + 44 + 22); // compact: tight gaps, a bigger station (0.1.21) // station buttons (44, compact 40) sit 22 (14) below the feet, 24 (16) above the dock
      mw = Math.min(520, (feetMax - top) / (ratio * .985), mainL - 80);
      mx = cmp ? mainL / 2 : Math.max(mw / 2 + 40, Math.min(320, mainL / 2)); my = top + Math.max(0, (feetMax - top - mw * ratio * .985) / 2); // compact: centred between the screen edge and the panel
    } else {
      main.style.left = main.style.bottom = "";
      this.$(".state").style.maxWidth = scr.classList.contains("low") ? (dock.offsetLeft - 38) + "px" : ""; // before measuring it
      const cov = scr.classList.contains("cover"), dockTop = H - 96 - dock.offsetHeight, stateBottom = this.$(".state").offsetTop + this.$(".state").offsetHeight;
      let top = stateBottom + 40, avail = dockTop - (16 + 44 + 14) - top;
      const tight = avail < 134; scr.classList.toggle("tight", tight); // short phone screen: tighten so the station buttons clear Start
      if (tight) { top = stateBottom + 10; avail += 30; }
      mw = Math.max(90, Math.min(268, avail / ratio, W - 32));
      mx = W / 2; my = top + Math.max(0, (avail - mw * ratio) / 2);
      if (scr.classList.contains("land")) { // short landscape: the station fills the column left of the controls
        top = stateBottom + 12; avail = H - 104 - top;
        mw = Math.min(avail / ratio, dock.offsetLeft - 32); mx = dock.offsetLeft / 2; my = top + Math.max(0, (avail - mw * ratio) / 2);
      }
      if (cov) { // folded Duo: the station takes everything between the title, the column under the clock and the controls
        const R = W - 92; top = stateBottom + 8; avail = dock.offsetTop - 14 - top;
        mw = Math.min(avail / ratio, R - 24); mx = R / 2 + 4; my = top + (avail - mw * ratio);
        scr.classList.remove("tight");
      }
    }
    const atWall = !!this._sceneBay || this._cfg.station_placement === "wall" ||
      ((!this._cfg.station_placement || this._cfg.station_placement === "auto") && (this._compactDock || this._cfg.room_photo === "scene"));
    if (atWall && !phone && !this._tall) mx = this.$(".main").offsetLeft / 2;
    mw = Math.max(phone ? 90 : 110, mw);
    mach.classList.toggle("big", mw >= 490); // room for "Clean water · OK" in every window
    mach.classList.toggle("tiny", mw < 240);
    mach.style.aspectRatio = `1 / ${ratio}`;
    mach.style.width = mw + "px"; mach.style.left = (mx - mw / 2) + "px"; mach.style.top = my + "px"; mach.style.setProperty("--mw", mw + "px");
    scr.classList.toggle("at-wall", atWall);
    const bounds = atWall && this._bounds;
    const mh = mw * ratio;
    const feet = my + mh * (bounds?.bottom || (atWall && this._stationPics !== STATION ? 1 : .985));
    if (this._sceneFloor) fitScene(this.$(".room-photo"), scr.clientWidth, H, feet, this._sceneFloor);
    const centre = mx + mw * ((bounds?.centre ?? .5) - .5), width = mw * (bounds?.width || 1);
    const wall = atWall && (this._compactDock ? { width: 418, depth: 416 } : { width: 460, depth: 480 });
    gd.style.left = centre + "px"; gd.style.top = feet + "px"; gd.style.width = width * .98 + "px";
    if (this._sceneFloor && atWall) {
      gd.style.setProperty("--span", width + "px");
      mach.style.setProperty("--base", (feet - my) + "px");
    }
    sa.style.left = mx + "px"; sa.style.top = (feet + (this._tall || phone ? 14 : scr.classList.contains("compact") ? 8 : 22)) + "px";
    sa.classList.remove("noicon"); if (!phone && !this._tall && sa.offsetWidth > 2 * Math.min(mx, this.$(".main").offsetLeft - mx) - 32) sa.classList.add("noicon"); // 16 px clear of the edge and the panel
    if (this._tall) { sa.style.left = (40 + sa.offsetWidth / 2) + "px"; sa.style.top = (feet - 44) + "px"; }
    if (phone && scr.classList.contains("land")) { sa.style.left = (dock.offsetLeft + dock.offsetWidth / 2) + "px"; sa.style.top = (dock.offsetTop - 58) + "px"; } // station buttons above Start
    if (phone && scr.classList.contains("cover")) { sa.style.left = (W - 90) + "px"; sa.style.top = "166px"; } // centred under iOS's clock
    if (this._sceneBay && scr.classList.contains("x50-scene")) {
      bayArtwork(this.$(".x50-bay"), this._cfg);
      const inset = this.$(".first").offsetLeft;
      const pos = fitBay(this, inset + mx, my + mh / 2, mw, mh);
      if (!this._tall && !scr.classList.contains("land") && !scr.classList.contains("cover")) {
        const half = sa.offsetWidth / 2 + 8;
        sa.style.left = Math.max(half, Math.min((phone ? W : main.offsetLeft) - half, pos.centre - inset)) + "px";
        sa.style.top = Math.min(H - dock.offsetHeight - (phone ? 164 : 82), pos.feet + (phone ? 14 : 22)) + "px";
      }
    }
    this._seat();
    this._slabLens();
    drawScene(this.$(".scene"), this.$(".screen").clientWidth, H, { left: this.$(".first").offsetLeft + centre - width / 2, top: my, width, height: mh, wall, feet }, this._day, phone || this._tall, this._cfg.floor_style); // a small station needs the phone floor to stand on it
    this._planKey = null; // size changed: redraw the plan
  }
  _seat() {
    this.$$(".seg").forEach((s) => { const on = s.querySelector("button.on"), l = s.querySelector(".lens"); if (!l) return; if (!on || !on.offsetWidth) { l.style.display = "none"; return; } l.style.display = ""; l.style.left = on.offsetLeft + "px"; l.style.width = on.offsetWidth + "px"; l.style.top = on.offsetTop + "px"; l.style.bottom = "auto"; l.style.height = on.offsetHeight + "px"; });
    const tl = this.$(".tablens"), t0 = this.$(".tab.on"); if (t0 && t0.offsetWidth) { tl.style.left = t0.offsetLeft + "px"; tl.style.width = t0.offsetWidth + "px"; }
  }
  _slabLens() {
    const scr = this.$(".screen"), defs = this.$(".defs"); defs.querySelectorAll(".px").forEach((f) => f.remove());
    this.$$(".lg.panel").forEach((e) => e.style.removeProperty("--pf"));
    if (!scr.classList.contains("fx") || this._phone) return;
    [this.$(".main"), this.$(".dock")].forEach((e, n) => {
      const w = Math.round(e.offsetWidth), h = Math.round(e.offsetHeight); if (!w || !h) return;
      const r = parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, id = "px" + n;
      defs.insertAdjacentHTML("beforeend", `<filter class="px" id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${lensPx(w, h, r, 24)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="36" xChannelSelector="R" yChannelSelector="G"/></filter>`);
      e.style.setProperty("--pf", `url(#${id}) ` + getComputedStyle(scr).getPropertyValue("--p-filter"));
    });
  }
  _setTab(t) {
    if (this._tab === "drive" && t !== "drive") { this._joyEnd(); this._stopVideo(); }
    this._tab = t; this._applyTabs(); this._seat(); this._update(true);
  }
  _setPtab(t) {
    if (this._ptab === "drive" && t !== "drive") { this._joyEnd(); this._stopVideo(); }
    this._ptab = t; if (t !== "clean") this._tab = t;
    this.$$(".tabbar .tab").forEach((b) => { b.classList.toggle("on", b.dataset.ptab === t); b.toggleAttribute("aria-current", b.dataset.ptab === t); });
    this._applyTabs(); this._seat(); this._update(true);
  }
  _applyTabs() {
    const scr = this.$(".screen"); let tab = this._tab;
    if (this._phone && tab === "shortcuts") tab = this._tab = "care";
    ["map", "drive", "shortcuts", "care"].forEach((t) => scr.classList.toggle("tab-" + t, t === tab));
    ["clean", "map", "drive", "care"].forEach((t) => scr.classList.toggle("pt-" + t, this._phone && t === this._ptab));
    this.$$(".ptabs button").forEach((b) => { b.classList.toggle("on", b.dataset.tab === tab); b.setAttribute("aria-selected", b.dataset.tab === tab); });
    this.$(".ptitle").textContent = { map: "Map", drive: "Drive", care: "Care", shortcuts: "Shortcuts" }[tab];
    if (tab !== "drive") this._stopVideo();
  }

  _fade(p = this.$$(".pane").find((e) => e.offsetWidth)) { // folded Duo: the edge with more to scroll to fades, so no line of text is cut across
    if (!p) return; p.classList.toggle("ft", p.scrollTop > 2); p.classList.toggle("fb", p.scrollTop + p.clientHeight < p.scrollHeight - 2);
  }

  // ---------- state ----------
  _phase() {
    if (!this.online) return { key: "unavailable", title: "Unavailable" };
    const vac = this.sv("vac"), st = this.sv("state"), wash = this.sv("wash"), ae = this.sv("autoEmpty");
    if (vac === "error" || st === "error" || (this.sv("problem") === "on" && this.attr("problem", "type") === "error")) return { key: "error", title: "Error" };
    if (wash === "washing" || st === "washing") return { key: "washing", title: "Washing mops" };
    if (wash === "drying" || st === "drying") return { key: "drying", title: "Drying" };
    if (st === "washing_paused" || wash === "paused") return { key: "wash_paused", title: "Paused" };
    if (ae === "active" || st === "auto_emptying" || st === "emptying") return { key: "emptying", title: "Emptying" };
    if (st === "remote_control") return { key: "remote", title: "Driving" }; // HA shows the vacuum as cleaning while it is driven by hand
    if (vac === "cleaning") return { key: "cleaning", title: "Cleaning" };
    if (vac === "paused") return { key: "paused", title: "Paused" };
    if (vac === "returning") return { key: "returning", title: "Returning" };
    if (vac === "docked") return { key: "docked", title: "Docked" };
    return { key: "idle", title: "Idle" };
  }
  get _compactDock() {
    return this._cfg.station_profile === "x50_master" || (this._cfg.station_profile !== "v50" && this._master);
  }
  get _plumbed() {
    const cfg = this._cfg;
    if (cfg.water_supply === "tanks") return false;
    return cfg.water_supply === "plumbed" || this._compactDock;
  }
  get _day() { const t = this._cfg && this._cfg.theme; return t === "day" || (t !== "evening" && !!this._hass && !!this._hass.themes && this._hass.themes.darkMode === false); }

  _update(force) {
    if (!this._root || !this._cfg) return;
    const scr = this.$(".screen"), M = this._M, on = this.online;
    // pending "sending" marks end when an entity this card uses changed
    Object.keys(this._pend).forEach((k) => { if (this._pend[k].used !== this._used) delete this._pend[k]; });
    scr.classList.toggle("plumbed", this._plumbed);
    const day = this._day; if (scr.classList.contains("day") !== day) { scr.classList.toggle("day", day); if (this._W) { this._layout(); force = true; } }
    const ph = this._phase(), docked = ["docked", "washing", "drying", "emptying", "wash_paused", "unavailable"].includes(ph.key) || (ph.key === "idle" && this.sv("vac") !== "idle");
    if (this._sceneBay && (ph.key === "washing" || ph.key === "drying")) scr.dataset.service = ph.key;
    else delete scr.dataset.service;
    scr.classList.toggle("unav", !on); scr.classList.toggle("away", !docked);
    // header
    this.$(".eyebrow").textContent = this.attr("vac", "friendly_name") || "MOVA";
    const ttl = this.$(".ttl"); ttl.textContent = ph.title; ttl.classList.toggle("err", ph.key === "error");
    const bat = this.num("battery"), pc = this.$(".pc"), bt = this.$(".batt");
    pc.innerHTML = bat == null ? "" : `${Math.round(bat)}<u>%</u>`; bt.style.display = bat == null ? "none" : ""; bt.style.setProperty("--bf", (bat || 0) + "%"); bt.classList.toggle("low", bat != null && bat < 20);
    this.$(".sub").textContent = this._subline(ph);
    if ((["compact", "low", "cover"].some((c) => scr.classList.contains(c))) && this._W) { const sh = this.$(".state").offsetHeight; if (sh !== this._stH) { this._stH = sh; this._layout(); force = true; } } // the wrapped title or subtitle moved the station
    this._station(ph, docked);
    this._dock(ph);
    this._mapPane(ph, docked, force);
    this._dnd();
    this._drivePane(ph);
    this._carePane();
    this._shortcuts();
    // pending marks on buttons
    this.$$("[data-pk]").forEach((b) => { const p = !!this._pend[b.dataset.pk]; b.classList.toggle("sending", p); b.toggleAttribute("aria-busy", p); });
    this._fade();
  }
  _modeKey() { const v = this.sv("mode"); if (MODE_LABEL[v]) return v; const a = String(this.attr("vac", "cleaning_mode") || "").toLowerCase().replace(/ /g, "_"); return MODE_LABEL[a] ? a : null; }
  _subline(ph) {
    if (ph.key === "unavailable") return "The robot is not reachable";
    if (ph.key === "error") return this.attr("error", "description") || nice(String(this.sv("error") || "").replace(/_/g, " ")) || "Check the robot";
    const mode = MODE_WORD[this._modeKey()] || "", suc = this.ok("suction") ? (SUCTION.find((s) => s[0] === this.sv("suction")) || [])[1] : null;
    const ms = [mode, suc && suc + " suction"].filter(Boolean);
    if (["cleaning", "paused", "returning"].includes(ph.key)) {
      const parts = [];
      const rid = this.attr("room", "room_id");
      if (this.ok("room") && rid != null) parts.push(this.roomName(rid, this.attr("room", "room_name")));
      if (this.ok("progress")) parts.push(`${Math.round(this.num("progress"))} %`);
      if (this.ok("area") && this.num("area") > 0) parts.push(`${Math.round(this.num("area"))} m²`);
      if (this.ok("time") && this.num("time") > 0) parts.push(`${Math.round(this.num("time"))} min`);
      if (ph.key === "returning") parts.unshift("Going back to the dock");
      return (parts.length ? parts : ms).join(" · ");
    }
    if (ph.key === "drying") return ["Drying the mops", this.ok("dryProg") && `${Math.round(this.num("dryProg"))} %`].filter(Boolean).join(" · ");
    if (ph.key === "washing") return "Washing the mops in the station";
    if (ph.key === "emptying") return "Emptying the dust bin into the bag";
    if (ph.key === "remote") return "Remote control";
    return [...ms, ph.key === "docked" && "Ready"].filter(Boolean).join(" · ");
  }
  _look(key) { const s = this.sv(key); const t = TANKS[key][s]; return t || (BAD.has(s) ? ["–", "off"] : [nice(String(s).replace(/_/g, " ")), "warn"]); }
  _station(ph, docked) {
    const pics = this._stationPics || STATION;
    const img = docked ? pics.docked : pics.away;
    if (img != null && this._img !== img) { this._img = img; this.$$(".machine img").forEach((e) => { e.src = img; }); }
    this.$(".machine").setAttribute("aria-label", `Robot station, robot ${docked ? "docked" : ph.key === "returning" ? "returning" : "out"}`);
    const bq = this.$(".bayq"); bq.querySelector("span").textContent = ph.key === "returning" ? "Returning" : "Robot away";
    // the robot reports one detergent state for both compartments (standard + pet odor)
    [["dirty_water_tank_status", "dirty", "Dirty water"], ["clean_water_tank_status", "clean", "Clean water"], ["dust_bag_status", "bag", "Dust bag"], ["detergent_status", "det", "Detergent pod (standard and pet odor)"]].forEach(([k, c, n]) => {
      const [w, look] = this._look(k), e = this.$(".tank." + c); e.className = `tank ${c} s-${look}`; e.querySelector("b").textContent = w; e.setAttribute("aria-label", `${n}: ${w}`);
    });
    const wash = this.sv("wash"), on = this.online;
    const set = (act, label, dis, ent) => { const b = this.$(`.stacts [data-act="${act}"]`); b.querySelector("span").textContent = label; b.disabled = !on || dis || !this.st(ent) || this.sv(ent) === "unavailable"; }; // never pressed reads unknown
    set("wash", wash === "washing" ? "Pause wash" : wash === "paused" ? "Resume wash" : "Wash mops", false, "btnWash");
    set("dry", wash === "drying" ? "Stop drying" : "Dry", false, "btnDry");
    set("empty", ph.key === "emptying" ? "Emptying" : "Empty bin", ph.key === "emptying", "btnEmpty");
  }
  _primary(ph) {
    if (["cleaning", "returning", "washing"].includes(ph.key)) return ["Pause", "pause", "pause"];
    if (["paused", "wash_paused"].includes(ph.key)) return ["Resume", "start", "play"];
    return ["Start", "start", "play"];
  }
  _dock(ph) {
    const on = this.online, M = this._robM();
    const [label, , icon] = this._primary(ph), st = this.$(".start");
    st.querySelector("b").textContent = label; st.querySelector(".orb").innerHTML = svg(icon, 20, "width:18px;height:18px");
    const rid = this.attr("room", "room_id"), room = this.ok("room") && rid != null ? this.roomName(rid, this.attr("room", "room_name")) : "";
    st.querySelector("small").textContent = ph.key === "cleaning" ? [room, this.ok("progress") && `${Math.round(this.num("progress"))} %`].filter(Boolean).join(" · ") || "Cleaning"
      : ph.key === "paused" ? (room ? `Paused · ${room}` : "Paused") : ph.key === "returning" ? "Going back to the dock" : ph.key === "washing" ? "Pause the mop wash"
        : ph.key === "wash_paused" ? "Resume the mop wash" : `Whole house${M ? ` · ${M.rooms.length} rooms` : ""}`;
    st.disabled = !on; st.setAttribute("aria-label", `${label}: ${st.querySelector("small").textContent}`);
    const busy = ["cleaning", "paused", "returning", "washing", "drying", "wash_paused", "remote"].includes(ph.key);
    this.$('[data-act="stop"]').disabled = !on || !busy;
    this.$('[data-act="home"]').disabled = !on || ph.key === "docked";
    // mode
    const seg = this.$(".seg.mode"), opts = (this.attr("mode", "options") || Object.keys(MODE_LABEL)).filter((o) => MODE_LABEL[o]), cur = on ? this._modeKey() : null;
    const key = opts.join() + "|" + this._phone;
    if (seg.dataset.k !== key) { seg.dataset.k = key; seg.querySelectorAll("button").forEach((b) => b.remove()); opts.forEach((o) => seg.insertAdjacentHTML("beforeend", `<button class="t" role="radio" data-act="mode" data-o="${o}" data-pk="mode:${o}">${MODE_LABEL[o]}</button>`)); }
    const mOk = on && this.ok("mode");
    seg.querySelectorAll("button").forEach((b) => { const s = b.dataset.o === cur; b.classList.toggle("on", s); b.setAttribute("aria-checked", s); b.disabled = !mOk; });
    // suction (committed on release)
    const sl = this.$(".slider"), sOk = on && this.ok("suction"), sv = this.sv("suction"), si = Math.max(0, SUCTION.findIndex((s) => s[0] === sv));
    sl.classList.toggle("disabled", !sOk); sl.setAttribute("aria-disabled", !sOk); sl.tabIndex = sOk ? 0 : -1;
    if (!this._drag) this._thumb(this.ok("suction") ? si : null);
    sl.querySelector(".shead b").textContent = this.ok("suction") ? SUCTION[si][1] : on && this.sv("suction") === "unavailable" ? "Not in this mode" : "–";
    sl.setAttribute("aria-valuenow", si); sl.setAttribute("aria-valuetext", this.ok("suction") ? SUCTION[si][1] : "unavailable");
    sl.querySelectorAll(".ticks span").forEach((t, i) => { t.classList.toggle("on", this.ok("suction") && i === si); t.classList.toggle("sending", !!this._pend["suction:" + t.dataset.o]); });
    this._seat();
  }
  _thumb(i) {
    const pc = i == null ? 0 : i * 100 / 3;
    this.$(".thumb").style.left = pc + "%"; this.$(".thumb").style.display = i == null ? "none" : ""; this.$(".fillv").style.width = pc + "%";
  }
  _bindSlider() {
    const sl = this.$(".slider"), tr = this.$(".track");
    const idx = (ev) => { const r = tr.getBoundingClientRect(); return Math.max(0, Math.min(3, Math.round((ev.clientX - r.left) / r.width * 3))); };
    const commit = (i) => { const o = SUCTION[i][0]; if (o !== this.sv("suction")) this.call("suction:" + o, "select", "select_option", { option: o }, { entity_id: this._e.suction }); };
    tr.addEventListener("pointerdown", (ev) => { if (sl.classList.contains("disabled")) return; this._drag = { id: ev.pointerId, i: idx(ev) }; tr.setPointerCapture(ev.pointerId); this._thumb(this._drag.i); ev.preventDefault(); });
    tr.addEventListener("pointermove", (ev) => { if (!this._drag || this._drag.id !== ev.pointerId) return; this._drag.i = idx(ev); this._thumb(this._drag.i); });
    const end = (ev, ok) => { if (!this._drag || this._drag.id !== ev.pointerId) return; const i = this._drag.i; this._drag = null; if (ok) commit(i); this._update(); };
    tr.addEventListener("pointerup", (ev) => end(ev, true));
    tr.addEventListener("pointercancel", (ev) => end(ev, false));
    sl.addEventListener("keydown", (ev) => {
      if (sl.classList.contains("disabled")) return;
      const cur = Math.max(0, SUCTION.findIndex((s) => s[0] === this.sv("suction"))), d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
      if (d) { ev.preventDefault(); const i = Math.max(0, Math.min(3, cur + d)); if (i !== cur) commit(i); }
    });
  }

  // ---------- clicks ----------
  _click(ev) {
    const b = ev.target.closest("[data-act]"); if (!b || b.disabled) return;
    const E = this._e, vac = { entity_id: E.vac }, ph = this._phase();
    switch (b.dataset.act) {
      case "primary": { const [, svc] = this._primary(ph); this.call("primary", "vacuum", svc, {}, vac); break; }
      case "stop": this.call("stop", "vacuum", "stop", {}, vac); break;
      case "home": this.call("home", "vacuum", "return_to_base", {}, vac); break;
      case "locate": this.call("locate", "vacuum", "locate", {}, vac); break;
      case "mode": if (b.dataset.o !== this._modeKey()) this.call("mode:" + b.dataset.o, "select", "select_option", { option: b.dataset.o }, { entity_id: E.mode }); break;
      case "creset": this._careReset(b.dataset.k); break;
      case "wash": this.call("wash", "button", "press", {}, { entity_id: E.btnWash }); break;
      case "dry": this.call("dry", "button", "press", {}, { entity_id: E.btnDry }); break;
      case "empty": this.call("empty", "button", "press", {}, { entity_id: E.btnEmpty }); break;
      case "dnd": if (this.ok("dnd")) this.call("dnd", "switch", this.sv("dnd") === "on" ? "turn_off" : "turn_on", {}, { entity_id: E.dnd }); break;
      case "vol": { const p = this.$(".volpop"), open = !p.classList.contains("on"); p.classList.toggle("on", open); b.setAttribute("aria-expanded", open); this._update(true); break; }
      case "zone": this._zoneMode(!this._zoning); break;
      case "layers": { const p = this.$(".laypop"), open = !p.classList.contains("on"); p.classList.toggle("on", open); b.setAttribute("aria-expanded", open); this._layMenu(); this._placeTools(); break; }
      case "layer": { const L = this._lay, k = b.dataset.k; L[k] = !L[k]; try { localStorage.setItem("mova-glass-layers", JSON.stringify(L)); } catch (e) { /* private mode */ } if (!L.found) this._find(null); this._layMenu(); this._update(true); break; }
      case "find": this._find(b.dataset.i === "" ? null : +b.dataset.i); break;
      case "findbig": this.$(".find").classList.toggle("big"); break;
      case "unsel": this._sel = []; this._zone = null; this._update(true); break;
      case "floor": this._goFloor(b.dataset.id); break;
      case "clean":
        if (this._away) break;
        if (this._zone) {
          const z = this._zone, box = [Math.min(z[0], z[2]), Math.min(z[1], z[3]), Math.max(z[0], z[2]), Math.max(z[1], z[3])].map(Math.round);
          if (this.call("clean", "vacuum", "send_command", { command: "clean_zone", params: { zones: [box] } }, vac)) { this._zone = null; this._zoneMode(false); }
        } else if (this._sel.length) {
          if (this.call("clean", "vacuum", "send_command", { command: "clean_segment", params: { segments: this._sel.slice() } }, vac)) { this._sel = []; this._update(true); }
        }
        break;
      case "video": this._startVideo(); break;
      case "unvideo": this._stopVideo(); break;
      case "sound": this._sound(!this._listening); break;
      case "photo": this._photo(); break;
      case "bgshot": this._roomShot(); break;
      case "dstop": this._joyEnd(true); break;
      case "run": this.call("run:" + b.dataset.id, "vacuum", "send_command", { command: "start_shortcut", params: { id: +b.dataset.id } }, vac); break;
      default: if (/^sk/.test(b.dataset.act)) this._skClick(b.dataset.act, b);
    }
  }

  // ---------- map pane ----------
  _zoneMode(on) {
    this._zoning = on; this.$(".screen").classList.toggle("zoning", on);
    this.$('[data-act="zone"]').setAttribute("aria-pressed", on);
    if (on) this._sel = []; else this._zone = null;
    this._update(true);
  }
  _SP(x, y) { const M = this._M, PS = this._PS; return this._ROT ? [(M.maxY - y) * PS, (M.maxX - x) * PS] : [(x - M.minX) * PS, (M.maxY - y) * PS]; }
  _PW(sx, sy) { const M = this._M, PS = this._PS; return this._ROT ? [M.maxX - sy / PS, M.maxY - sx / PS] : [sx / PS + M.minX, M.maxY - sy / PS]; }
  _bindPlan() {
    const ov = this.$(".ov");
    const pt = (ev) => { const r = ov.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    ov.addEventListener("pointerdown", (ev) => { if (!this._M || !this._PS) return; this._pd = { id: ev.pointerId, a: pt(ev), b: pt(ev) }; if (this._zoning) { ov.setPointerCapture(ev.pointerId); ev.preventDefault(); } });
    ov.addEventListener("pointermove", (ev) => {
      if (!this._pd || this._pd.id !== ev.pointerId) return; this._pd.b = pt(ev);
      if (this._zoning) { const [a, b] = [this._PW(...this._pd.a), this._PW(...this._pd.b)]; this._zone = [a[0], a[1], b[0], b[1]]; this._drawZone(); }
    });
    ov.addEventListener("pointerup", (ev) => {
      const d = this._pd; this._pd = null; if (!d || d.id !== ev.pointerId) return;
      const moved = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);
      if (this._zoning) { if (moved < 8) this._zone = null; this._update(true); return; }
      if (moved > 10) return;
      const pin = this._pinAt(...d.b); if (pin != null) { this._find(pin); return; }
      if (this._fi != null) this._find(null);
      if (this._away) return; // room ids repeat between floors: a tap here would clean another room
      const [x, y] = this._PW(...d.b), room = this._M.rooms.find((r) => r.id > 0 && inPoly(x, y, r.poly)); // 0: floor that is in no room yet
      if (!room) { this._sel = []; } else { const i = this._sel.indexOf(room.id); i >= 0 ? this._sel.splice(i, 1) : this._sel.push(room.id); }
      this._update(true);
    });
    ov.addEventListener("pointercancel", () => { this._pd = null; });
  }
  _drawZone() {
    const z = this._zone, r = this.$(".ov .zone");
    if (!z) { r.style.display = "none"; return; }
    const a = this._SP(z[0], z[1]), b = this._SP(z[2], z[3]);
    r.setAttribute("x", Math.min(a[0], b[0])); r.setAttribute("y", Math.min(a[1], b[1])); r.setAttribute("width", Math.abs(a[0] - b[0])); r.setAttribute("height", Math.abs(a[1] - b[1])); r.style.display = "";
  }
  _mapAttrs() {
    let rooms = this.attr("map", "rooms");
    if (typeof rooms === "string") { try { rooms = JSON.parse(rooms); } catch (e) { rooms = null; } }
    const pos = this.attr("map", "vacuum_position");
    let done = this.attr("map", "completed_segments"); if (done == null) done = this.attr("vac", "completed_segments");
    if (this._modeKey() === "mopping_after_sweeping") this._afterT = Date.now();
    if (Date.now() - (this._afterT || 0) < 600000) done = null; // the robot lists rooms as done after the sweep pass, before the mop pass (and before some are swept); between the passes the mode reads "Sweeping" for a while
    return { mapId: this.attr("map", "map_id"), rooms, pos: pos && Number.isFinite(+pos.x) ? pos : null, done: Array.isArray(done) ? done.map(Number) : [] };
  }
  // The floor on screen: the one picked, else the picked clean's (its own map when that is no floor now), else the robot's.
  _pickFloor(cleaning) {
    if (cleaning) this._fl = null;
    const H = this._ht, rec = H && H.rec, trk = this._hsel && this._tmap ? this._tmap.get(+this._hsel) : null, own = rec && this._fl == null ? H.M : null;
    const f = own ? { M: own } : this._floorOf(this._fl) || this._floorOf(rec ? rec.map_id : trk) || this._floorOf(this.attr("map", "map_id")) || (this._F || [])[0];
    if (f && f.M !== this._M) { this._M = f.M; this._sel = []; this._zone = null; if (this._zoning) { this._zoning = false; this.$(".screen").classList.remove("zoning"); this.$('[data-act="zone"]').setAttribute("aria-pressed", false); } }
    this._own = !!own;
    // what is loaded belongs to a map the card does not have: a past clean's, or the latest clean when that was on another floor
    const M = this._M, last = this._tracks && this._tmap ? this._tmap.get(this._tracks[0]) : null, not = (id) => String(id) !== String(M.map_id);
    this._off = !M || own ? false : rec ? not(rec.map_id) && (!this._mapNo || (rec.saved_maps || []).some((id) => String(id) === String(rec.map_id))) : !this._hsel && !cleaning && last != null && not(last);
  }
  // The robot's saved maps from the add-on (rest_command.mova_map): the floors the config has no plan of. Again when a map changes.
  async _loadFloors() {
    const r0 = this.attr("map", "rooms"), key = [this.attr("map", "map_id"), this.attr("map", "updated_at"), r0 && typeof r0 === "object" ? Object.values(r0).map((r) => r && r.name).join() : ""].join("|");
    if (this._mapNo || this._flBusy || this._flKey === key || !this._tracks || this._flW) return;
    const wait = (this._flT || 0) + (this._flFail ? 5000 * 2 ** Math.min(this._flFail, 8) : 15000) - Date.now();
    if (wait > 0) { this._flW = setTimeout(() => { this._flW = null; if (this.isConnected) this._update(true); }, wait); return; } // nothing else may change meanwhile
    this._flBusy = true; this._flT = Date.now();
    const cfg = this._cfg, r = await this._rest("mova_map", {}), maps = r.ok && Array.isArray(r.body.maps) ? r.body.maps : null, out = [];
    for (const m of maps || []) {
      const had = this._Fc.find((f) => String(f.M.map_id) === String(m.map_id));
      if (had && had.gen && m.name) had.name = m.name;
      if (had && !m.selected) continue;
      const b = m.selected ? r.body : (await this._rest("mova_map", { map: +m.map_id })).body, plan = String(b.map_id) === String(m.map_id) && planOf(b); // an add-on without ?map= answers with the selected one
      const ids = (rooms) => rooms.map((q) => q.id).filter((id) => id > 0).sort().join();
      if (had && (!plan || ids(plan.rooms) === ids(had.M.rooms))) continue; // the plan in the config is good; with other rooms it is out of date
      const own = had ? had.cfg : (Array.isArray(cfg.floors) ? cfg.floors : []).find((f) => f && String(f.map_id) === String(m.map_id)) || (!cfg.plan && maps.length === 1 ? cfg : {});
      if (own.hide) continue;
      const M = plan && buildModel({ ...own, plan }); if (M) out.push({ M, name: had ? had.name : own.name || own.floor_name || m.name || `Map ${m.map_id}`, auto: true });
    }
    this._flBusy = false;
    if (cfg !== this._cfg) { this._flT = 0; this._update(true); return; }
    if (r.missing) { this._mapNo = true; this._update(true); return; }
    if (!maps) { this._flFail = (this._flFail || 0) + 1; this._update(true); return; }
    this._flFail = 0; this._flKey = key;
    const at = (id) => maps.findIndex((m) => String(m.map_id) === String(id));
    this._saved = maps.map((m) => String(m.map_id));
    const cur = this._Fc.filter((f) => at(f.M.map_id) >= 0 && !out.some((o) => String(o.M.map_id) === String(f.M.map_id))); // a plan of a map the robot has replaced goes
    this._F = cur.length || out.length ? [...cur, ...out] : this._Fc; if (this._F !== this._Fc) this._F.sort((a, b) => at(a.M.map_id) - at(b.M.map_id));
    this._update(true);
  }
  _goFloor(id) { // its newest clean comes with it, as in the vendor app
    const home = String(this._robM().map_id) === String(id), t = home ? null : (this._tracks || []).find((k) => this._tmap && String(this._tmap.get(k)) === String(id));
    this._pickTrack(t ? String(t) : ""); this._fl = home ? null : id; this._update(true);
  }
  _floorBar(cleaning) {
    const el = this.$(".floors"), F = this._F || [], show = F.length > 1 && !cleaning, rob = this._floorOf(this.attr("map", "map_id"));
    el.classList.toggle("on", show); if (!show) return;
    const key = [this._M.uid, rob && rob.M.uid, ...F.map((f) => f.M.uid + f.name)].join(); if (el.dataset.k === key) return; el.dataset.k = key;
    el.innerHTML = F.map((f) => `<button data-act="floor" data-id="${esc(f.M.map_id)}" aria-pressed="${f.M === this._M}">${esc(f.name)}${f === rob ? '<i aria-label="the robot is here"></i>' : ""}</button>`).join("");
  }
  _mapPane(ph, docked, force) {
    this._pickFloor(["cleaning", "paused", "returning"].includes(ph.key));
    const M = this._M, setup = this.$(".setup");
    setup.style.display = M ? "none" : "flex";
    this.$(".planwrap").style.display = M ? "" : "none";
    this._loadFloors();
    if (!M) {
      const lp0 = this.attr("map", "live_path"); if (lp0 && Array.isArray(lp0.points)) this._feedPath(lp0); else if (this._hass && !this._tracks && this._lpRest !== false) this._pull(); // the floors come after it
      setup.innerHTML = this._mapNo || this._lpRest === false || this._flFail ? "<div><b>No map yet.</b><br>Add the package <b>docs/ha/mova_map_path.yaml</b> to Home Assistant, or run <b>card/export_plan.py</b> on the add-on's map and paste its output under <b>plan:</b>.</div>" : this._flKey != null ? "<div><b>The robot has no saved map yet.</b></div>" : "<div>Loading the map…</div>"; this.$(".pfoot .f1").textContent = ""; this.$(".pfoot .f2").textContent = ""; return; }
    const mp = this._mapAttrs();
    // staleness: a known map id or room list that differs from the plan's. Unknown is not stale
    const roomIds = mp.rooms && typeof mp.rooms === "object" ? Object.keys(mp.rooms).filter((k) => !(mp.rooms[k] && mp.rooms[k].hidden)).sort().join() : null; // the plan has no hidden rooms
    // coordinates and room ids of another saved map mean nothing on this plan: no robot, trail, room marks or commands
    // a robot gives a map a new id when it updates it. Without a way to fetch the maps, a plan whose id it no longer has is that same map, out of date
    const diff = mp.mapId != null && String(mp.mapId) !== String(M.map_id), gone = !this._own && diff && !this._floorOf(mp.mapId) && (this._saved ? !this._saved.includes(String(M.map_id)) : this._mapNo || this._lpRest === false);
    const other = this._own || (diff && !gone), away = this._own || (other && !!this._floorOf(mp.mapId)); // away: another floor, or the map of a past clean, on screen by choice
    const auto = (this._F.find((f) => f.M === M) || {}).auto;
    const stale = gone || (other ? !away : !auto && roomIds != null && roomIds !== M.rooms.map((r) => String(r.id)).sort().join());
    this._away = other;
    if (other) { mp.pos = null; mp.done = []; }
    mp.other = other;
    if (other !== !!this._otherMap) { this._otherMap = other; this._trail = []; }
    this.$(".banner").innerHTML = other ? 'On another saved map<span class="more">: position not shown</span>' : 'Plan out of date<span class="more">: export it again</span>';
    const why = this._ht && this._off ? this._offWhy(this._ht.rec) : ""; // a past clean that is not drawn says so on the plan: the phone's footer has no room for it
    if (why) this.$(".banner").textContent = `Not drawn: ${why}`;
    this.$(".banner").classList.toggle("on", stale || !!why);
    this.$('[data-act="vol"]').disabled = !this.online;
    this.$('[data-act="locate"]').disabled = !this.online;
    this.$('[data-act="zone"]').disabled = !this.online || other;
    this.$('.callout [data-act="clean"]').disabled = !this.online;
    const wrap = this.$(".planwrap"); if (!wrap.offsetWidth) { this._planKey = null; return; }
    const robotIn = docked && this.online && !other;
    const key = [M.uid, wrap.clientWidth, wrap.clientHeight, robotIn, this._day, stale].join();
    if (key !== this._planKey) { this._planKey = key; this._drawPlan(robotIn, stale); }
    // trail: positions this card has seen while open, cleared when a new task starts
    const cleaning = ["cleaning", "paused", "returning"].includes(ph.key);
    if (cleaning && !this._wasCleaning) { this._trail = []; this._mopSeen = false; }
    if (this.sv("state") === "mopping" || this.sv("state") === "sweeping_and_mopping") this._mopSeen = true;
    const lp = this.attr("map", "live_path");
    if (lp && typeof lp === "object" && Array.isArray(lp.points)) this._feedPath(lp);
    else if (cleaning && this._lpRest !== false && Date.now() - (this._pullT || 0) > 15000) this._pull(); // no attribute (no saved map yet): ask the route now and then
    this._histMenu(cleaning); this._floorBar(cleaning); this._pullClean(cleaning);
    this._wasCleaning = cleaning;
    if (cleaning && mp.pos) { // the fallback trail, typed by what the robot does now
      const st = this.sv("state"), K = st === "mopping" ? "M" : st === "sweeping_and_mopping" ? "W" : "S", l = this._trail[this._trail.length - 1];
      if (!l || l[0] !== +mp.pos.x || l[1] !== +mp.pos.y) this._trail.push(K !== this._trailK || !l ? [+mp.pos.x, +mp.pos.y, K] : [+mp.pos.x, +mp.pos.y]);
      this._trailK = K;
    }
    this._overlay(ph, mp, docked); this._layMenu();
    const f1 = this.$(".pfoot .f1"), f2 = this.$(".pfoot .f2");
    const rid = this.attr("room", "room_id");
    if (cleaning) {
      f1.innerHTML = `<b>${esc(this._doing(ph))}</b>${this.ok("room") && rid != null ? " · " + esc(this.roomName(rid, this.attr("room", "room_name"))) : ""}`;
      f2.innerHTML = [this.ok("area") && `<b>${Math.round(this.num("area"))} m²</b>`, this.ok("time") && `<b>${Math.round(this.num("time"))} min</b>`].filter(Boolean).join(" · ");
    } else {
      f1.innerHTML = this._zoning ? "<b>Zone</b> · drag a rectangle, then Clean zone" : this._ht ? "" : away ? `The robot is on <b>${esc(this._floorOf(mp.mapId).name)}</b>` : other ? "Rooms cannot be picked on this map" : (n => n ? `<b>${n} room${n > 1 ? "s" : ""}</b> · tap a room to clean it` : "")(M.rooms.filter((r) => r.id > 0).length); // a past clean: its line and the menu need the room
      if (this._ht && this._ht.rec && this.$(".screen").classList.contains("phone")) f1.innerHTML = [this._ht.rec.area != null && `<b>${+this._ht.rec.area} m²</b>`, `<b>${+this._ht.rec.minutes || 0} min</b>`].filter(Boolean).join(" · "); // f2 is not shown there
      f2.innerHTML = this._ht ? this._trackLine() : away ? "No cleans here yet" : this._lastClean();
    }
    // volume popover
    const vol = this.num("volume"), vin = this.$(".volpop input");
    if (this._root.activeElement !== vin) { vin.value = vol == null ? 0 : vol; this.$(".volpop b").textContent = vol == null ? "–" : Math.round(vol); }
    vin.disabled = !this.online || !this.ok("volume"); vin.classList.toggle("sending", !!this._pend.vol);
    this._placeTools();
  }
  _dnd() {
    // do not disturb capsule
    const dnd = this.$(".dnd"), ds = this.sv("dndStart"), de = this.sv("dndEnd");
    dnd.querySelector("b").textContent = !BAD.has(ds) && !BAD.has(de) ? `${ds}–${de}` : "Do not disturb";
    dnd.classList.toggle("off", this.sv("dnd") !== "on"); dnd.disabled = !this.online || !this.ok("dnd");
    dnd.setAttribute("aria-label", `Do not disturb ${this.sv("dnd") === "on" ? "on" : "off"}${!BAD.has(ds) ? `, ${ds} to ${de}` : ""}. Tap to turn it ${this.sv("dnd") === "on" ? "off" : "on"}`);
  }
  _lastClean() {
    const h = this.st("history"); if (!h || !h.attributes) return "";
    const recs = Object.values(h.attributes).filter((v) => v && typeof v === "object" && "timestamp" in v).sort((a, b) => b.timestamp - a.timestamp);
    const r = recs[0]; if (!r) return "";
    return `Last clean <b>${esc(r.cleaned_area)}</b> · <b>${esc(r.cleaning_time)}</b>`;
  }
  get _cover() { return this.$(".screen").classList.contains("cover"); }
  _coLow() { const c = this.$(".screen").classList; return c.contains("cover") || c.contains("compact") && !c.contains("tall"); } // Duo on its side: the callout sits under the plan
  _drawPlan(robotIn, stale) {
    const M = this._M, wrap = this.$(".planwrap"), plan = this.$(".plan");
    const W = wrap.clientWidth, H = wrap.clientHeight, m = this._coLow() ? 8 : 10, top = this._coLow() && !stale ? m : 72; // room above the plan for the callout (compact: only for the banner)
    const fit = (rot, w = W, h = H - top + m) => Math.min((w - 2 * m) / (rot ? M.HH : M.HW), (h - 2 * m) / (rot ? M.HW : M.HH));
    this._ROT = fit(true) >= fit(false);
    let PS = fit(this._ROT), low = 0, side = false;
    if (this._cover) { // folded Duo: the plan, either way up, beside the clock or under it, whichever draws it larger
      const C = [[true, W - 62, H, 0], [false, W - 62, H, 0], [true, W, H - 88, 88], [false, W, H - 88, 88]].map(([q, w, h, t]) => ({ q, t, s: fit(q, w, h) })), b = C.reduce((a, c) => (c.s > a.s * 1.02 ? c : a));
      this._ROT = b.q; PS = b.s; low = b.t; side = !b.t;
    }
    PS = this._PS = Math.max(.001, PS);
    const pw = (this._ROT ? M.HH : M.HW) * PS, ph = (this._ROT ? M.HW : M.HH) * PS;
    plan.style.width = pw + "px"; plan.style.height = ph + "px"; plan.style.left = (side ? Math.max(m, (W - 62 - pw) / 2) : (W - pw) / 2) + "px"; plan.style.top = Math.round(this._cover ? low + (H - low - ph) / 2 : top + (H - top - ph) / 2) + "px";
    const pad = this._cover ? 60 : 28, cv = this.$(".house");
    cv.style.left = -pad + "px"; cv.style.top = -pad + "px"; cv.style.width = pw + 2 * pad + "px"; cv.style.height = ph + 2 * pad + "px";
    this._drawn = []; houseCanvas(cv, M, PS, pad, this._ROT, robotIn, this._drawn);
    const ov = this.$(".ov"); ov.setAttribute("width", pw); ov.setAttribute("height", ph); ov.setAttribute("viewBox", `0 0 ${pw} ${ph}`);
    this.$(".lbls").innerHTML = ""; // rebuilt with positions by _overlay
    this._labelsKey = null;
  }
  _P(poly) { return "M" + poly.map(([x, y]) => this._SP(x, y).map((v) => v.toFixed(1)).join(",")).join("L") + "Z"; }
  _overlay(ph, mp, docked) {
    const M = this._M, PS = this._PS; if (!PS) return;
    const cur = ["cleaning", "paused", "returning"].includes(ph.key) && this.ok("room") ? +this.attr("room", "room_id") : null;
    const fx = this.$(".ov .fx"), sels = this.$(".ov .sels"), rob = this.$(".ov .robot");
    // done rooms: a faint clean sheen
    fx.innerHTML = `<defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".42" stop-color="#fff" stop-opacity=".05"/><stop offset=".5" stop-color="#fff" stop-opacity=".2"/><stop offset=".58" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient></defs>`
      + M.rooms.filter((r) => mp.done.includes(r.id)).map((r) => `<path d="${this._P(r.poly)}" fill="url(#sheen)"/>`).join("")
      + this._zonesSvg(PS) + (this._off ? "" : this._dirtSvg(PS) + (this._lay.path ? this._pathSvg(PS) : "") + this._suckSvg(PS) + this._pinsSvg(PS));
    sels.innerHTML = (cur != null && M.rooms.some((r) => r.id === cur) ? `<path class="cur" d="${this._P(M.rooms.find((r) => r.id === cur).poly)}"/>` : "")
      + this._sel.map((id) => M.rooms.find((r) => r.id === id)).filter(Boolean).map((r) => `<path class="sel" d="${this._P(r.poly)}"/>`).join("");
    // robot out of the dock: blue dot with its heading
    rob.innerHTML = "";
    if (!docked && this.online && mp.pos) {
      const [rx, ry] = this._SP(+mp.pos.x, +mp.pos.y), a = (+mp.pos.a || 0) * Math.PI / 180, [hx, hy] = this._SP(+mp.pos.x + Math.cos(a) * 400, +mp.pos.y + Math.sin(a) * 400);
      const ang = Math.atan2(hy - ry, hx - rx), RC = Math.max(26, 700 * PS), Rr = Math.max(6.5, 175 * PS);
      const arc = (r, t) => [rx + Math.cos(t) * r, ry + Math.sin(t) * r].map((v) => v.toFixed(1)).join(",");
      rob.innerHTML = `<defs><radialGradient id="cone" cx="${rx}" cy="${ry}" r="${RC}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0A84FF" stop-opacity=".8"/><stop offset=".7" stop-color="#0A84FF" stop-opacity=".3"/><stop offset="1" stop-color="#0A84FF" stop-opacity="0"/></radialGradient></defs>
        <path d="M${rx},${ry}L${arc(RC, ang - .45)}A${RC},${RC} 0 0 1 ${arc(RC, ang + .45)}Z" fill="url(#cone)"/>
        <circle cx="${rx}" cy="${ry}" r="${Rr + 2}" fill="#fff" style="filter:drop-shadow(0 1px 3px rgba(0,0,0,.45))"/><circle cx="${rx}" cy="${ry}" r="${Rr - .5}" fill="#0A84FF"/>
        <path d="M${arc(Rr * .55, ang)}L${arc(Rr * .55, ang + 2.4)}L${arc(Rr * .55, ang - 2.4)}Z" fill="#fff"/>`;
    }
    this._drawZone();
    // labels: every room; the room the callout names keeps its name in the callout
    const named = !this._zone && this._sel.length === 1 ? this._sel[0] : null;
    const lbls = this.$(".lbls");
    const lkey = [PS, named, cur, mp.done.join("."), this._ROT].join();
    if (lkey !== this._labelsKey) {
      this._labelsKey = lkey; lbls.innerHTML = "";
      M.rooms.forEach((r) => {
        if (r.id === named) return;
        const [sx, sy] = this._SP(r.lx, r.ly);
        const t = document.createElement("div"); t.className = "rl" + (r.id === cur ? " cur" : mp.done.includes(r.id) ? " done" : ""); t.style.left = sx + "px"; t.style.top = sy + "px"; t.textContent = r.name; t.dataset.id = r.id;
        lbls.appendChild(t);
        // a room narrower than its name but tall enough: the name runs along it
        const pts = r.poly.map(([x, y]) => this._SP(x, y)), bw = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])), bh = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
        if (t.offsetWidth > bw - 6 && bh > t.offsetWidth + 6 && bh > bw) t.classList.add("v");
      });
      if (this._coLow()) { const pl = this.$(".plan").offsetLeft, ww = this.$(".planwrap").clientWidth; // a name at the plan's edge stays in the panel
        for (const t of lbls.children) { const w2 = (t.classList.contains("v") ? t.offsetHeight : t.offsetWidth) / 2; t.style.left = Math.max(w2 - pl, Math.min(ww - pl - w2, parseFloat(t.style.left))) + "px"; if (this._cover && t.classList.contains("v")) { const h2 = t.offsetWidth / 2; t.style.top = Math.max(h2 + 2, Math.min(this.$(".plan").clientHeight - h2 - 2, parseFloat(t.style.top))) + "px"; } } }
      this._unclash(lbls);
    }
    this._callout(named);
  }
  // labels that collide move apart vertically, inside the plan
  _unclash(lbls) {
    const L = [...lbls.children], ph = this.$(".plan").clientHeight;
    for (let pass = 0; pass < 8; pass++) {
      let moved = false;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j];
        const ax = parseFloat(a.style.left), ay = parseFloat(a.style.top), bx = parseFloat(b.style.left), by = parseFloat(b.style.top);
        const wh = (e) => e.classList.contains("v") ? [e.offsetHeight, e.offsetWidth] : [e.offsetWidth, e.offsetHeight], [aw, ah] = wh(a), [bw, bh] = wh(b);
        const ox = (aw + bw) / 2 + 4 - Math.abs(ax - bx), oy = (ah + bh) / 2 + 4 - Math.abs(ay - by);
        if (ox > 0 && oy > 0) { const s = by >= ay ? 1 : -1, d = oy / 2 + .5; a.style.top = Math.max(12, Math.min(ph - 12, ay - s * d)) + "px"; b.style.top = Math.max(12, Math.min(ph - 12, by + s * d)) + "px"; moved = true; }
      }
      if (!moved) break;
    }
  }
  _callout(named) {
    const co = this.$(".callout"), st = this.$(".ov .stem"), anc = this.$(".ov .anchor"), M = this._M, on = this.online;
    const rooms = this._sel.map((id) => M.rooms.find((r) => r.id === id)).filter(Boolean);
    const show = !!this._zone || rooms.length > 0;
    co.classList.toggle("on", show); st.style.display = anc.style.display = show ? "" : "none";
    const low = this._coLow(); this.$(".pfoot").classList.toggle("under", show && low);
    if (!show) return;
    const go = co.querySelector(".go");
    let ax, ay;
    if (this._zone) {
      const z = this._zone, w = Math.abs(z[2] - z[0]), h = Math.abs(z[3] - z[1]);
      co.querySelector("b").textContent = "Zone"; co.querySelector("small").textContent = `${(w / 1000).toFixed(1)} × ${(h / 1000).toFixed(1)} m`;
      go.textContent = "Clean zone"; go.disabled = !on || w <= 100 || h <= 100; // the add-on refuses a side of 100 mm or less
      const a = this._SP(z[0], z[1]), b = this._SP(z[2], z[3]); ax = (a[0] + b[0]) / 2; ay = Math.min(a[1], b[1]);
    } else {
      const last = rooms[rooms.length - 1], suc = this.ok("suction") ? (SUCTION.find((s) => s[0] === this.sv("suction")) || [])[1] : null;
      co.querySelector("b").textContent = rooms.length === 1 ? last.name : `${rooms.length} rooms`;
      co.querySelector("small").textContent = rooms.length === 1 ? [MATN[last.mat], suc && suc + " suction"].filter(Boolean).join(" · ") : rooms.map((r) => r.name).join(" · ");
      go.textContent = "Clean"; go.disabled = !on;
      [ax, ay] = this._SP(last.lx, last.ly);
    }
    const pw = this.$(".plan").clientWidth, land = this.$(".screen").classList.contains("land");
    anc.setAttribute("cx", ax); anc.setAttribute("cy", ay);
    // landscape phone: the callout sits in the title row, between the title and the Do-not-disturb chip
    let bl = 0, br = 0;
    if (land) { const pl = this.$(".plan").getBoundingClientRect().left; bl = this.$(".ptitle").getBoundingClientRect().right + 10 - pl; br = this.$(".dnd").getBoundingClientRect().left - 10 - pl; }
    co.style.maxWidth = land ? Math.max(0, br - bl) + "px" : "";
    let cl = Math.min(pw + 6 - co.offsetWidth, Math.max(-6, ax - co.offsetWidth * .42)); const ct = low ? this.$(".planwrap").clientHeight - (this._cover ? co.offsetHeight - 26 : 4) - this.$(".plan").offsetTop : -co.offsetHeight - 14;
    if (this._cover) { const pl = this.$(".plan").offsetLeft; cl = Math.max(4 - pl, Math.min(this.$(".planwrap").clientWidth - 4 - pl - co.offsetWidth, cl)); }
    if (land) cl = Math.max(bl, Math.min(br - co.offsetWidth, cl));
    co.style.left = Math.round(cl) + "px"; co.style.top = Math.round(ct) + "px";
    st.setAttribute("x1", ax); st.setAttribute("y1", ay); st.setAttribute("x2", ax); st.setAttribute("y2", low ? ct + 1 : ct + co.offsetHeight - 1);
  }
  // map tools go in an empty corner of the plan box (outside every room); else at the right edge
  _placeTools() {
    const mt = this.$(".maptools"), plan = this.$(".plan"), wrap = this.$(".planwrap"), M = this._M; if (!M || !this._PS) return;
    const w = mt.offsetWidth, h = mt.offsetHeight, pw = plan.clientWidth, ph = plan.clientHeight, pl = plan.offsetLeft, pt = plan.offsetTop;
    const lb = [...this.$(".lbls").children].map((e) => { const v = e.classList.contains("v"), w2 = (v ? e.offsetHeight : e.offsetWidth) / 2 + 4, h2 = (v ? e.offsetWidth : e.offsetHeight) / 2 + 4, x = parseFloat(e.style.left), y = parseFloat(e.style.top); return [x - w2, y - h2, x + w2, y + h2]; });
    const noLbl = (x0, y0) => !lb.some((r) => r[0] < x0 + w && x0 < r[2] && r[1] < y0 + h && y0 < r[3]);
    const free = (x0, y0) => { if (!noLbl(x0, y0)) return false; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 6; j++) { const [x, y] = this._PW(x0 + w * i / 4, y0 + h * j / 6); if (M.rooms.some((r) => inPoly(x, y, r.poly))) return false; } return true; };
    const cands = [[pw - w - 6, 6], [6, 6], [pw - w - 6, ph - h - 6], [6, ph - h - 6]];
    // over the floor is fine as a second choice, over a room label never
    const edge = this._cover && [wrap.clientWidth - w - 4 - pl, wrap.clientHeight + 26 - h - pt]; // folded Duo: one row in the bottom right corner, beside the footer
    const c = edge || cands.find(([x, y]) => free(x, y)) || [...cands, [pw - w - 6, (ph - h) / 2], [6, (ph - h) / 2]].find(([x, y]) => noLbl(x, y));
    let left, top;
    if (c) { left = pl + c[0]; top = pt + c[1]; } else { left = wrap.clientWidth - w; top = pt; }
    mt.style.left = Math.round(left) + "px"; mt.style.top = Math.round(top) + "px";
    const lp = this.$(".laypop"), lb2 = this.$('[data-act="layers"]');
    if (lp.classList.contains("on")) {
      lp.style.top = Math.round(Math.max(0, Math.min(wrap.clientHeight - lp.offsetHeight, top + lb2.offsetTop + lb2.offsetHeight / 2 - lp.offsetHeight / 2))) + "px";
      lp.style.left = Math.round(left > wrap.clientWidth / 2 ? left - 246 : left + w + 10) + "px";
      if (this._cover) { lp.style.left = wrap.clientWidth - 240 + "px"; lp.style.top = Math.round(top - lp.offsetHeight - 10) + "px"; }
    }
    const vp = this.$(".volpop"), vb = this.$('[data-act="vol"]');
    vp.style.top = Math.round(top + vb.offsetTop + vb.offsetHeight / 2 - 28) + "px";
    vp.style.left = Math.round(left > wrap.clientWidth / 2 ? left - 270 : left + w + 10) + "px";
    if (this._cover) { vp.style.left = wrap.clientWidth - 264 + "px"; vp.style.top = Math.round(top - 66) + "px"; } // above the row
  }

  // ---------- drive ----------
  _drivePane(ph) {
    const on = this.online && !["washing", "drying", "error"].includes(ph.key); // the add-on refuses remote steps then
    this.$(".joy").classList.toggle("disabled", !on); this.$(".joy").setAttribute("aria-disabled", !on);
    this.$('[data-act="dstop"]').disabled = !this.online;
    this.$('[data-act="video"]').disabled = !this.online || !this.st("camera");
    this.$$(".cbtn").forEach((b) => { b.disabled = !this.online; });
    const inset = this.$(".inset canvas");
    const M = this._robM();
    if (this.$(".pane.drive").offsetWidth && M && inset.offsetWidth) {
      const mp = this._mapAttrs(), key = [M.uid, inset.offsetWidth, inset.offsetHeight, mp.pos && [mp.pos.x, mp.pos.y, mp.pos.a].join()].join();
      if (key !== this._insetKey) { this._insetKey = key; this._drawInset(inset, mp.pos, M); }
    }
  }
  _drawInset(cv, pos, M) {
    const b = cv.getBoundingClientRect(), D = window.devicePixelRatio || 1, W = b.width, H = b.height;
    const s = Math.min((W - 20) / M.HH, (H - 20) / M.HW);
    const off = document.createElement("canvas"); const pad = this._cover ? 40 : 6; houseCanvas(off, M, s, pad, true, false);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D); const c = cv.getContext("2d");
    const ox = (W - M.HH * s) / 2 - pad, oy = (H - M.HW * s) / 2 - pad;
    c.drawImage(off, ox * D, oy * D);
    if (!pos) return;
    const rx = ox + pad + (M.maxY - pos.y) * s, ry = oy + pad + (M.maxX - pos.x) * s; c.setTransform(D, 0, 0, D, 0, 0);
    const a = Math.atan2(-Math.cos((pos.a || 0) * Math.PI / 180), -Math.sin((pos.a || 0) * Math.PI / 180)), RC = 46;
    let g = c.createRadialGradient(rx, ry, 0, rx, ry, RC); g.addColorStop(0, "rgba(10,132,255,.85)"); g.addColorStop(.7, "rgba(10,132,255,.35)"); g.addColorStop(1, "rgba(10,132,255,0)");
    c.fillStyle = g; c.beginPath(); c.moveTo(rx, ry); c.arc(rx, ry, RC, a - .45, a + .45); c.closePath(); c.fill();
    c.beginPath(); c.arc(rx, ry, 7.5, 0, 7); c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 4; c.fill(); c.shadowBlur = 0;
    c.beginPath(); c.arc(rx, ry, 5, 0, 7); c.fillStyle = "#0A84FF"; c.fill();
  }
  _bindJoy() {
    const joy = this.$(".joy"), puck = this.$(".puck");
    const vec = (ev) => { const r = joy.getBoundingClientRect(), R = r.width / 2; let dx = (ev.clientX - r.left - R) / R, dy = (ev.clientY - r.top - R) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } return [dx, dy]; };
    joy.addEventListener("pointerdown", (ev) => {
      if (joy.classList.contains("disabled") || this._joy) return;
      joy.setPointerCapture(ev.pointerId); ev.preventDefault();
      this._joy = { id: ev.pointerId, v: vec(ev), last: 0 }; this._joyTick();
      this._joyT = setInterval(() => this._joyTick(), 250);
    });
    joy.addEventListener("pointermove", (ev) => { if (this._joy && this._joy.id === ev.pointerId) { this._joy.v = vec(ev); this._joyPuck(); } });
    joy.addEventListener("pointerup", (ev) => { if (this._joy && this._joy.id === ev.pointerId) this._joyEnd(); });
    joy.addEventListener("pointercancel", (ev) => { if (this._joy && this._joy.id === ev.pointerId) this._joyEnd(); });
    joy.addEventListener("lostpointercapture", () => { if (this._joy) this._joyEnd(); });
  }
  _joyPuck() {
    const v = this._joy ? this._joy.v : [0, 0], r = this.$(".joy").offsetWidth * .3;
    this.$(".puck").style.transform = `translate(${v[0] * r}px,${v[1] * r}px)`;
    this.$$(".chev path").forEach((p) => p.classList.toggle("lit", !!this._joy && ({ f: -v[1], b: v[1], l: -v[0], r: v[0] }[p.dataset.d] > .3)));
  }
  _joyTick() {
    const j = this._joy; if (!j) return;
    this._joyPuck();
    const now = performance.now(); if (now - j.last < 245) return; // at most one step per 0.25 s
    const k = this._speed === "slow" ? .5 : 1, [dx, dy] = j.v;
    const velocity = Math.round(Math.max(-300, Math.min(300, -dy * 300 * k))), rotation = Math.round(Math.max(-180, Math.min(180, -dx * 180 * k)));
    if (!velocity && !rotation) return;
    j.last = now; this._moved = true;
    if (this._hass && this.online) try { this._hass.callService("vacuum", "send_command", { command: "remote_control_move_step", params: { rotation, velocity } }, { entity_id: this._e.vac }); } catch (e) { /* the card never throws */ }
  }
  // one 0/0 step ends a drive: release, cancel, tab change, page hidden, disconnect, Stop
  _joyEnd(force) {
    clearInterval(this._joyT); this._joyT = null;
    const was = this._joy; this._joy = null;
    if (this._root) this._joyPuck();
    if ((this._moved || force) && this._hass && this.online) {
      this._moved = false;
      try { this._hass.callService("vacuum", "send_command", { command: "remote_control_move_step", params: { rotation: 0, velocity: 0 } }, { entity_id: this._e.vac }); } catch (e) { /* never throws */ }
    }
    return was;
  }
  _startVideo() {
    const box = this.$(".stream"); if (box.firstChild || !this._hass) return;
    const so = this.st("camera"); if (!so) return;
    let el;
    if (customElements.get("ha-camera-stream")) { el = document.createElement("ha-camera-stream"); el.hass = this._hass; el.stateObj = so; el.muted = true; el.controls = false; }
    else { el = document.createElement("img"); el.alt = "Live video"; el.src = so.attributes && so.attributes.entity_picture || ""; }
    box.appendChild(el);
    const label = /^de\b/i.test(this._hass?.language) ? "Livebild als Hintergrund" : "Use frame as background";
    box.insertAdjacentHTML("beforeend", `<div class="lg live"><i></i>Live</div><button class="lg round camx" data-act="unvideo" aria-label="Stop live video">${svg("close")}</button>
<button class="lg round cbtn s" data-act="sound" aria-label="Robot sound" aria-pressed="false">${svg("mute")}</button>
<button class="lg round cbtn m" aria-label="Talk through the robot" aria-pressed="false">${svg("mic")}</button>
<button class="lg round cbtn p" data-act="photo" aria-label="Take a photo">${svg("photo")}</button>
<button class="lg round cbtn bgshot" data-act="bgshot" aria-label="${label}" title="${label}">${svg("bgshot")}</button>
<div class="lg camn" role="status"></div>`);
    this.$(".poster").style.display = "none";
    // tap to start, tap to send: on iPhone a hold was cancelled by the microphone prompt and by the mic's start-up
    this.$(".cbtn.m").addEventListener("click", () => (this._talk ? this._talkUp(true) : this._talkDown()));
  }
  _stopVideo() {
    if (!this._root) return;
    this._shot?.close();
    const box = this.$(".stream"); if (!box.firstChild) return;
    this._talkUp(false); clearTimeout(this._noteT); clearTimeout(this._soundT);
    if (this._listening) { this._listening = false; this._rest("mova_listen", { on: false }); } // the robot's microphone never stays on
    box.innerHTML = ""; this.$(".poster").style.display = "";
  }

  // ---------- robot path: the camera's live_path attribute, the rest through rest_command.mova_map_path (GET /api/map/path) ----------
  // Points are [x, y] (a line to it) or [x, y, kind] (a piece starts: S sweep, W sweep and mop, M mop); a lower-case kind on
  // the first point of a chunk continues a piece; [x, y, kind, n] starts pass n of the job (the mop pass after the sweep).
  // Without live_path (an older add-on) the card draws its own pose trail.
  _feedPath(a) {
    let P = this._lp; const from = +a.n - a.points.length;
    if (!P || P.id !== a.id) { P = this._lp = { id: a.id, n: from, pts: [] }; P.need = true; }
    else if (from > P.n) P.need = true; // points missed while the card was closed or asleep: fetch the whole path
    this._addPts(P, a.points.slice(Math.max(0, P.n - from)), from > P.n);
    P.n = Math.max(P.n, +a.n); P.k = +a.k || 1; P.obs = Array.isArray(a.obstacles) ? a.obstacles : []; if (Array.isArray(a.suction)) P.suc = a.suction;
    if (P.pts.length > 10000) P.pts.splice(0, P.pts.length - 9000); // the add-on keeps 8000
    if (P.need) this._pull();
  }
  _addPts(P, pts, gap) {
    pts.forEach((p, i) => {
      if (!Array.isArray(p) || !Number.isFinite(+p[0]) || !Number.isFinite(+p[1])) return;
      const k = typeof p[2] === "string" ? p[2] : "", start = k && (k === k.toUpperCase() || (i === 0 && (gap || !P.pts.length)));
      P.pts.push(start ? [+p[0], +p[1], k.toUpperCase(), ...(Number.isInteger(p[3]) ? [p[3]] : [])] : [+p[0], +p[1]]);
    });
  }
  async _pull() { // 5 s apart, doubling after each failure up to 10 min, so a broken rest_command does not flood HA's log
    if (this._pulling || this._lpRest === false || Date.now() - (this._pullT || 0) < 5000 * 2 ** Math.min(this._pullFail || 0, 7)) return;
    this._pulling = true; this._pullT = Date.now();
    const r = await this._rest("mova_map_path", { since: 0, id: "" });
    this._pulling = false;
    if (r.missing) { this._lpRest = false; return; } // not set up: live_path alone, from when the card opened
    const b = r.body, P = this._lp;
    if (!r.ok || !Array.isArray(b.points)) { this._pullFail = (this._pullFail || 0) + 1; return; }
    if (P && b.id !== P.id && this.attr("map", "live_path")) { this._pullFail = 0; P.need = false; return; } // the route serves the first robot only: this card shows another one
    this._pullFail = 0; this._lpRest = true; this._tracks = Array.isArray(b.tracks) ? b.tracks.map(Number).filter(Number.isFinite) : [];
    if (Array.isArray(b.saved_maps) && !this._flKey) this._saved = b.saved_maps.map(String);
    this._tmap = new Map(Array.isArray(b.track_maps) && Array.isArray(b.tracks) ? b.tracks.map((t, i) => [+t, b.track_maps[i]]) : []); // the map of each past clean (an older add-on: unknown)
    const Q = { id: b.id, n: +b.from, pts: [], k: +b.k || 1, obs: Array.isArray(b.obstacles) ? b.obstacles : [], suc: Array.isArray(b.suction) ? b.suction : null };
    this._addPts(Q, b.points, true); Q.n = +b.n;
    if (P && P.id === Q.id && P.n > Q.n) Q.pts.push(...P.pts.slice(-(P.n - Q.n))), Q.n = P.n; // pushed while this was on its way
    this._lp = Q; this._update();
  }
  async _pickTrack(v) {
    this._hsel = v || null; this._fl = null; this._ht = null; this._cd = null; this._cdT = 0; this._find(null);
    if (v) {
      const r = await this._rest("mova_map_path", { track: +v }), b = r.body;
      if (this._hsel !== v) return;
      let M = null; // on a map that is no floor now (replaced since, or one the robot had just begun), or with floor found that was in no room: the map as it was then
      if (r.ok && (!this._floorOf(b.map_id) || b.new_floor) && !this._mapNo) {
        const m = await this._rest("mova_map", { track: +v }); if (this._hsel !== v) return;
        if (m.missing) this._mapNo = true;
        const plan = String(m.body.track) === v && planOf(m.body); M = plan ? buildModel({ plan }) : null; // an add-on without ?track= answers with the selected map
      }
      this._ht = { M, pts: [], k: +b.k || 1, obs: Array.isArray(b.obstacles) ? b.obstacles : [], rec: r.ok ? b : null, why: b.reason };
      if (r.ok && Array.isArray(b.points)) this._addPts(this._ht, b.points, true);
    }
    this._update();
  }
  _histMenu(cleaning) {
    const h = this.sv("history"); // a new cleaning record: its history map comes with it, so list it
    if (this._lpRest === true && this._histSeen !== undefined && h !== this._histSeen) this._pull();
    this._histSeen = h;
    const s = this.$(".hist"), list = this._tracks || [], show = !cleaning && this._lpRest === true && list.length > 0;
    if (cleaning && this._hsel) { this._hsel = null; this._ht = null; }
    s.hidden = !show; if (!show) return;
    const on = (t) => { const f = (this._F || []).length > 1 && this._tmap && this._floorOf(this._tmap.get(t)); return f ? ` · ${f.name}` : ""; };
    const key = list.map((t) => t + on(t)).join();
    if (s.dataset.k !== key) { s.dataset.k = key; s.innerHTML = `<option value="">Latest clean</option>` + list.map((t) => `<option value="${t}">${esc(this._when(t) + on(t))}</option>`).join(""); }
    if (s.value !== (this._hsel || "")) s.value = this._hsel || "";
  }
  _when(t) { return new Date(t * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); }
  _trackLine() {
    const b = this._ht.rec; if (!b) return `No path for that clean${this._ht.why ? ` (${esc(this._ht.why)})` : ""}`;
    const k = new Set(this._ht.pts.filter((p) => p.length >= 3).map((p) => p[2])), what = k.has("W") || (k.has("S") && k.has("M")) ? "Vacuum and mop" : k.has("M") ? "Mop" : "Vacuum";
    return [`<b>${what}</b>`, b.area != null && `<b>${+b.area} m²</b>`, `<b>${+b.minutes || 0} min</b>`, this._off ? "not drawn" : this._own && "old map"].filter(Boolean).join(" · ");
  }
  _offWhy() { return this._mapNo ? "it was on another map" : "its map cannot be read"; }
  _doing(ph) { // what the robot does now, and what follows in a "mopping after sweeping" job
    const st = this.sv("state"), after = this._modeKey() === "mopping_after_sweeping";
    const mopped = this._mopSeen || !!(this._lp && this._lp.pts.some((p) => p[2] === "M" || p[2] === "W"));
    if (ph.key === "returning" && after && !mopped) return "To the station, mopping follows"; // a station visit between the passes
    if (ph.key !== "cleaning") return ph.title;
    if (st === "sweeping") return after ? "Vacuuming, mopping follows" : "Vacuuming";
    if (st === "mopping") return after ? "Mopping after vacuuming" : "Mopping";
    if (st === "sweeping_and_mopping") return "Vacuuming and mopping";
    return ph.title;
  }
  // the saved map's blocked cells inside rooms (furniture, pillars), no-go and no-mop zones, virtual walls; from the plan, so drawn once per layout
  _zonesSvg(PS) {
    const M = this._M, key = [M.uid, PS, this._ROT, this._day].join();
    if (this._zKey === key) return this._zSvg;
    const box = ([x0, y0, x1, y1]) => "M" + [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => this._SP(x, y).map((v) => v.toFixed(1)).join(",")).join("L") + "Z";
    const grey = this._day ? "#8e8e93" : "#48484a", dot = this._day ? 'fill="#6e6e73" fill-opacity=".5"' : 'fill="#fff" fill-opacity=".28"';
    const runs = (B) => (B ? B.runs.map(([y, a, e]) => box([B.l + a * B.g, B.t + y * B.g, B.l + e * B.g, B.t + (y + 1) * B.g])).join("") : "");
    const inRug = ([y, a, e]) => { const B = M.carpet, x = B.l + (a + e) / 2 * B.g, yy = B.t + (y + .5) * B.g; return M.rugs.some((q) => x >= q[0] && x <= q[2] && yy >= q[1] && yy <= q[3]); };
    const cells = runs(M.blocked), rug = M.rugs.map(box).join("") // a rug's box over its ragged cells
      + runs(M.carpet && { ...M.carpet, runs: M.carpet.runs.filter((r) => !inRug(r)) });
    const line = ([x0, y0, x1, y1]) => `M${this._SP(x0, y0).map((v) => v.toFixed(1)).join(",")}L${this._SP(x1, y1).map((v) => v.toFixed(1)).join(",")}`;
    this._zKey = key;
    const polys = M.rooms.map((r) => this._P(r.poly)).join("");
    return (this._zSvg = `<defs><clipPath id="rooms"><path d="${polys}"/></clipPath>`
      + `<pattern id="nogo" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${grey}" fill-opacity=".45"/><line x1="0" y1="0" x2="0" y2="6" stroke="#fff" stroke-opacity=".35" stroke-width="2"/></pattern>`
      + `<pattern id="rug" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".75" ${dot}/><circle cx="3" cy="3" r=".75" ${dot}/></pattern></defs>`
      + (rug ? `<path d="${rug}" fill="url(#rug)" clip-path="url(#rooms)"><title>Carpet</title></path>` : "")
      + (cells ? `<path d="${cells}" fill="${grey}" fill-opacity=".5" clip-path="url(#rooms)"><title>Not reachable</title></path>` : "")
      + M.noMop.map((q) => `<path d="${box(q)}" fill="#5ac8fa" fill-opacity="${this._day ? ".18" : ".12"}" stroke="${this._day ? "#007aff" : "#5ac8fa"}" stroke-opacity=".85" stroke-width="1.5" stroke-dasharray="4 3"><title>No-mop zone</title></path>`).join("")
      + M.noGo.map((q) => `<path d="${box(q)}" fill="url(#nogo)" stroke="${grey}" stroke-width="1.5"><title>No-go zone</title></path>`).join("")
      + (M.vwalls.length ? `<path d="${M.vwalls.map(line).join("")}" fill="none" stroke="#ff453a" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"><title>Virtual wall</title></path>` : ""));
  }
  // as the vendor app: a thin line where the robot swept, a darker wet tint of the floor where it mopped, round pins for obstacles
  _pathSvg(PS) {
    const cap = 'fill="none" stroke-linejoin="round" stroke-linecap="round"';
    // the pose trail only stands in for an add-on that sends no path: with live_path or the route, an empty path while
    // the robot moves is travel, which the robot does not report and the card does not draw [observed, MOVA S70]
    const T = this._ht || (this._lp ? (this._lp.pts.length > 1 ? this._lp : null) : this._trail.length > 1 ? { pts: this._trail, k: 1 } : null);
    if (!T) return "";
    const lastPt = T.pts[T.pts.length - 1], key = [this._M.uid, T === this._ht ? "h" : T === this._lp ? T.id : "t", T.pts.length, lastPt, T.pts[0], T.k, JSON.stringify(T.obs || []), !!this._cd, PS, this._ROT, this._day].join("|");
    if (key === this._pKey) return this._pSvg; // rebuilt only when the path, its scale or the layout changed
    this._pKey = key;
    const k = T.k || 1, xy = (p) => this._SP(p[0] * k, p[1] * k).map((v) => v.toFixed(1)).join(",");
    const last = Math.max(1, ...T.pts.map((p) => p[3] || 1)), B = [0, 1].map(() => ({ sweep: "", mop: "" })); // B[0]: earlier passes
    let moves = "", kind = "S", pass = 1, prev = null;
    T.pts.forEach((p) => {
      const start = p.length >= 3 || !prev;
      if (p.length >= 3) kind = p[2];
      if (p.length === 4) pass = p[3];
      if (start && prev && p.length >= 3) moves += `M${xy(prev)}L${xy(p)}`; // between pieces the robot moved without cleaning
      const b = B[pass === last ? 1 : 0], seg = (start ? "M" : "L") + xy(p); // kind and pass change only where a piece starts
      if (kind !== "M") b.sweep += seg;
      if (kind === "M" || kind === "W") b.mop += seg;
      prev = p;
    });
    const wet = this._day ? 'stroke="#2a5d8a" stroke-opacity=".20"' : 'stroke="#9fd4ff" stroke-opacity=".16"', roller = 270 * PS;
    const draw = (b, o) => (b.mop ? `<path d="${b.mop}" ${cap} ${wet} stroke-width="${roller}" opacity="${o}" clip-path="url(#rooms)"/><path d="${b.mop}" ${cap} stroke="#fff" stroke-opacity=".18" stroke-width=".8" opacity="${o}"/>` : "")
      + (b.sweep ? (this._day ? `<path d="${b.sweep}" ${cap} stroke="#1c1c1e" stroke-opacity=".35" stroke-width="3.4" opacity="${o}"/>` : "") // day: a dark edge, so the white line shows on light floors
        + `<path d="${b.sweep}" ${cap} stroke="#fff" stroke-opacity=".9" stroke-width="1.6" opacity="${o}" style="filter:drop-shadow(0 0 1px rgba(0,0,0,.35))"/>` : "");
    const r = Math.max(4.5, 90 * PS);
    return (this._pSvg = draw(B[0], .7) // an earlier pass of the job (the sweep before the mop pass)
      + (moves ? `<path d="${moves}" ${cap} stroke="#fff" stroke-opacity=".4" stroke-width="1" stroke-dasharray="2 4"/>` : "")
      + draw(B[1], 1)
      + (this._cd ? [] : T.obs || []).filter((o) => Array.isArray(o) && Number.isFinite(+o[0]) && Number.isFinite(+o[1])).map((o) => { const [x, y] = this._SP(+o[0], +o[1]), c = `cx="${x.toFixed(1)}" cy="${y.toFixed(1)}"`; return `<g style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))"><title>Obstacle</title><circle ${c} r="${r.toFixed(1)}" fill="#0A84FF" stroke="#fff" stroke-width="1.5"/><circle ${c} r="${(r * .35).toFixed(1)}" fill="#fff"/></g>`; }).join(""));
  }
  // ---------- what a clean found: rest_command.mova_map_clean (GET /api/map/clean) and mova_map_clean_photo ----------
  // Objects with their photo, spots it could not reach, the dirt map, and the suction along the path. Without the
  // rest_command (an older add-on or package) none of this shows and the plain obstacle dots stay.
  get _lay() {
    if (!this._layV) { let v = null; try { v = JSON.parse(localStorage.getItem("mova-glass-layers")); } catch (e) { /* none */ } this._layV = { path: true, found: true, dirt: false, suck: false, ...(v && typeof v === "object" ? v : {}) }; }
    return this._layV;
  }
  async _pullClean(cleaning) { // a past clean once; the live map when its obstacles change, 15 s apart at most
    const sel = this._hsel, trk = sel || (!cleaning && this._tracks && this._tracks[0]) || ""; // docked: the newest record, which has the dirt map and the missed spots
    if (!sel && !cleaning && this._lpRest !== false && !this._tracks) return; // the list is on its way
    const key = trk ? String(trk) : "live" + JSON.stringify((this._lp && this._lp.obs) || []);
    if (this._cdFor !== (trk || "live")) { this._cdFor = trk || "live"; this._cdT = 0; this._cdFail = 0; }
    if (this._cdNo || this._cdBusy || (this._cd && this._cdKey === key && !(cleaning && Date.now() - this._cdT > 60000)) || Date.now() - (this._cdT || 0) < 15000 * 2 ** Math.min(this._cdFail || 0, 5)) return;
    this._cdBusy = true; this._cdT = Date.now();
    const r = await this._rest("mova_map_clean", trk ? { track: +trk } : {}), b = r.body;
    this._cdBusy = false;
    if (r.missing) { this._cdNo = true; return; }
    if (sel !== this._hsel) { this._cdT = 0; return; }
    if (!r.ok || !Array.isArray(b.found)) { this._cdFail = (this._cdFail || 0) + 1; return; }
    const cur = this._fi != null ? this._finds()[this._fi] : null;
    this._cdFail = 0; this._cdKey = key;
    // made on another map the robot has now (another floor): nothing of it has a place on this plan. An id it no longer has says nothing
    const ids = [b.map_id != null ? b.map_id : this.attr("map", "map_id"), this._M && this._M.map_id].map(String), now = (b.saved_maps || []).map(String);
    if (ids[0] !== ids[1] && ids.every((id) => now.includes(id))) Object.assign(b, { found: [], missed: [], dirt: null, rooms: [], suction: null });
    this._cd = { trk, found: b.found, missed: Array.isArray(b.missed) ? b.missed : [], dirt: b.dirt, rooms: Array.isArray(b.rooms) ? b.rooms : [], suction: b.suction };
    if (cur) { const i = this._finds().findIndex((f) => (cur.id ? f.id === cur.id : f.x === cur.x && f.y === cur.y && f.type === cur.type)); if (i < 0) this._find(null); else this._fi = i; } // the open sheet stays, its photo may be on the way
    this._update(true);
  }
  // pins in one list: objects first, then missed spots with a place of their own or, without one, their room's label
  _finds() {
    const D = this._cd, M = this._M; if (!D || !M) return [];
    const at = (m) => { if (m.x != null) return [m.x, m.y]; const r = M.rooms.find((q) => q.id === m.room); return r ? [r.lx, r.ly - 350] : null; };
    return [...D.found, ...D.missed.map((m) => { const p = at(m); return p && { miss: m.reason, room: m.room, x: p[0], y: p[1] }; }).filter(Boolean)];
  }
  _pinAt(px, py) {
    if (this._off || !this._cd || !this._lay.found || !this._PS) return null;
    let best = null, d = 24;
    this._finds().forEach((f, i) => { const [x, y] = this._SP(f.x, f.y), h = Math.hypot(x - px, y - py); if (h < d) { d = h; best = i; } });
    return best;
  }
  _pinsSvg(PS) {
    if (!this._cd || !this._lay.found) return "";
    const r = Math.min(15, Math.max(8, 110 * PS));
    return this._finds().map((f, i) => {
      const [x, y] = this._SP(f.x, f.y).map((v) => +v.toFixed(1)), R = i === this._fi ? r * 1.35 : r, g = f.miss ? "miss" : foundGroup(f.type);
      const fill = f.ignore === 1 ? "#8e8e93" : FOUND_C[g], pic = f.photo ? `<circle cx="${(x + R * .75).toFixed(1)}" cy="${(y - R * .75).toFixed(1)}" r="${(R * .34).toFixed(1)}" fill="#fff" stroke="${fill}" stroke-width="1"/>` : "";
      return `<g class="pin" data-i="${i}" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))"><title>${esc(foundName(f))}</title><circle cx="${x}" cy="${y}" r="${R.toFixed(1)}" fill="${fill}" stroke="#fff" stroke-width="1.5"/>`
        + `<g transform="translate(${(x - R * .62).toFixed(1)} ${(y - R * .62).toFixed(1)}) scale(${(R * 1.24 / 20).toFixed(3)})" fill="#fff">${FOUND_I[g]}</g>${pic}</g>`;
    }).join("");
  }
  _dirtSvg(PS) {
    const D = this._cd && this._lay.dirt && this._cd.dirt; if (!D || !Array.isArray(D.runs)) return "";
    if (this._dKey === D && this._dPS === PS + "|" + this._ROT + this._day) return this._dSvg;
    const box = ([row, a, e]) => { const p = this._SP(D.x + a * D.grid, D.y + row * D.grid), q = this._SP(D.x + e * D.grid, D.y + (row + 1) * D.grid); return `M${p[0].toFixed(1)},${p[1].toFixed(1)}H${q[0].toFixed(1)}V${q[1].toFixed(1)}H${p[0].toFixed(1)}Z`; };
    const d = [1, 2].map((v) => D.runs.filter((r) => r[3] === v).map(box).join(""));
    this._dKey = D; this._dPS = PS + "|" + this._ROT + this._day;
    return (this._dSvg = (d[0] ? `<path d="${d[0]}" fill="#30D158" fill-opacity="${this._day ? ".16" : ".12"}"/>` : "") + (d[1] ? `<path d="${d[1]}" fill="#FF9F0A" fill-opacity=".62"><title>Dirtier floor</title></path>` : ""));
  }
  // the path split where the suction changed: recorded by the add-on, so only for cleans it saw
  _sucks() {
    const k = this._ht ? this._ht.k : this._lp ? this._lp.k : 1;
    if (this._ht) return this._cd && Array.isArray(this._cd.suction) ? { k, p: this._cd.suction } : null;
    const L = this._lp; if (!L || !Array.isArray(L.suc) || !L.suc.length) return null;
    const off = L.n - L.pts.length, m = [...L.suc.map(([i, v]) => [Math.max(0, i - off), v]), [L.pts.length, 0]];
    return { k, p: m.slice(0, -1).map(([i, v], j) => [v, L.pts.slice(Math.max(0, i - (L.pts[i] && L.pts[i].length < 3 ? 1 : 0)), m[j + 1][0])]) };
  }
  _suckSvg(PS) {
    if (!this._lay.suck) return "";
    const S = this._sucks();
    if (S) return S.p.map(([v, pts]) => {
      let d = "", kind = "S"; pts.forEach((p, i) => { if (p.length >= 3) kind = p[2].toUpperCase(); if (kind !== "M") d += (i === 0 || p.length >= 3 || !d ? "M" : "L") + this._SP(p[0] * S.k, p[1] * S.k).map((q) => q.toFixed(1)).join(","); });
      return d ? `<path d="${d}" fill="none" stroke="${SUCK_C[v] || "#8e8e93"}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".95"/>` : "";
    }).join("");
    return (this._cd ? this._cd.rooms : []).map((q) => { const r = this._M.rooms.find((m) => m.id === q.id); return r ? `<path d="${this._P(r.poly)}" fill="${SUCK_C[q.suction] || "#8e8e93"}" fill-opacity=".34"/>` : ""; }).join("");
  }
  _layMenu() {
    const b = this.$('[data-act="layers"]'), D = this._cd; if (!b) return;
    if (b.hidden !== !D) { b.hidden = !D; if (!D) this.$(".laypop").classList.remove("on"); }
    if (!D) return;
    const photos = D.found.filter((f) => f.photo).length, S = this._sucks(), L = this._lay, n = D.found.length + D.missed.length;
    const dirty = D.dirt && D.dirt.runs ? D.dirt.runs.filter((r) => r[3] === 2).reduce((a, r) => a + r[2] - r[1], 0) * (D.dirt.grid / 1000) ** 2 : 0;
    const row = (k, name, info, on = true) => `<button data-act="layer" data-k="${k}" aria-pressed="${String(!!L[k])}"${on ? "" : " disabled"}><i></i>${name}<small>${info}</small></button>`;
    const h = row("path", "Path", "") + row("found", "Found", n ? `${n}${photos ? `, ${photos} with photo` : ""}` : "nothing", n > 0)
      + row("dirt", "Dirt", D.dirt ? (dirty ? `${dirty.toFixed(1)} m² dirtier` : "evenly clean") : D.trk ? "not recorded" : "after the clean", !!D.dirt)
      + row("suck", "Suction", S ? "along the path" : D.rooms.length ? "room settings" : "not recorded", !!(S || D.rooms.length))
      + (L.suck && (S || D.rooms.length) ? `<div class="key">${SUCK_N.map((t, i) => `<span style="--c:${SUCK_C[i]}">${t}</span>`).join("")}</div>` : "");
    const p = this.$(".laypop"); if (p.dataset.h !== h) { p.dataset.h = h; p.innerHTML = h; }
  }
  _find(i) {
    const box = this._root && this.$(".find"), F = this._finds(), f = i == null ? null : F[i]; if (!box) return;
    const was = this._fi; this._fi = f ? i : null;
    if (!f) { box.classList.remove("on", "big"); if (was != null) this._update(true); return; }
    this._sel = [];
    const M = this._M, room = f.miss ? M.rooms.find((r) => r.id === f.room) : M.rooms.find((r) => inPoly(f.x, f.y, r.poly));
    const line = [room && room.name, f.confidence != null && `${Math.round(f.confidence)}% sure`, f.type != null && !FOUND_N[f.type] && `type ${f.type}`, f.ignore === 1 && "ignored"].filter(Boolean).join(" · ");
    const nav = F.length > 1 ? `<div class="nav"><button data-act="find" data-i="${(i + F.length - 1) % F.length}" aria-label="Previous">‹</button><span>${i + 1} of ${F.length}</span><button data-act="find" data-i="${(i + 1) % F.length}" aria-label="Next">›</button></div>` : "";
    box.innerHTML = (f.miss ? "" : `<button class="ph" data-act="findbig" aria-label="Larger photo" disabled>${f.id ? "Loading…" : "No photo"}</button>`)
      + `<div class="fd"><b>${esc(foundName(f))}</b><small>${esc(line)}</small>${nav}</div><button class="x" data-act="find" data-i="" aria-label="Close">${svg("close")}</button>`;
    const wrap = this.$(".planwrap"), y = this.$(".plan").offsetTop + this._SP(f.x, f.y)[1]; box.classList.toggle("up", y > wrap.clientHeight * .55); // not over its own pin
    box.classList.add("on"); if (f.miss || !f.id) box.classList.remove("big");
    if (f.id) this._findPhoto(f.id);
    this._update(true);
  }
  // a photo the add-on does not have yet is asked of the robot (202 until it is there: 12 to 32 s while it cleans)
  async _findPhoto(id) {
    const C = this._phC || (this._phC = new Map()), end = Date.now() + 90000;
    const open = () => { const f = this._fi == null ? null : this._finds()[this._fi]; return this.isConnected && !!f && f.id === id; }; // by id: the list is new after each refresh
    const say = (t) => { const ph = this.$(".find .ph"); if (ph && ph.textContent !== t) { ph.textContent = t; ph.disabled = true; } };
    if (this._phAsk === id) return; // its loop runs already
    this._phAsk = id;
    let why = "";
    while (!C.has(id) && open() && this._phAsk === id) {
      const trk = this._cd.trk, r = await this._rest("mova_map_clean_photo", { id, ...(trk ? { track: +trk } : {}) });
      if (r.ok && /^[A-Za-z0-9+/=]+$/.test(r.body.jpg_b64 || "")) { C.set(id, r.body.jpg_b64); if (C.size > 24) C.delete(C.keys().next().value); break; }
      why = r.body.reason || "";
      if ((r.status && !["asked", "not now"].includes(why)) || r.missing || Date.now() > end) break; // no status: the phone lost the connection, try again
      if (open() && this._phAsk === id) say(why === "asked" ? "Fetching it from the robot…" : "Trying again…");
      await new Promise((ok) => setTimeout(ok, 3000));
    }
    if (this._phAsk === id) this._phAsk = null;
    if (!open()) return;
    const ph = this.$(".find .ph"), b = C.get(id); if (!ph) return;
    if (!b) { say(why === "gone" ? "The robot no longer has this photo" : why === "off" ? "Photos are off in the add-on" : why === "asked" ? "Not here yet, tap the pin again" : "Photo not available"); return; }
    const f = this._finds()[this._fi]; f.photo = true;
    ph.innerHTML = `<img alt="${esc(foundName(f))}" src="data:image/jpeg;base64,${b}">`; ph.disabled = false; this._update(true);
  }

  // ---------- drive: robot sound, talk, photo (mova-local /api/listen and /api/talk through two rest_commands) ----------
  _note(text, ms = 3000) {
    const n = this._root && this.$(".camn"); if (!n) return;
    n.textContent = text; clearTimeout(this._noteT);
    if (ms) this._noteT = setTimeout(() => { n.textContent = ""; }, ms);
  }
  // { ok, status, body } of a rest_command; never throws. status 0: Home Assistant refused or could not send it
  async _rest(name, data) {
    try {
      const r = await this._hass.callService("rest_command", name, data, undefined, false, true), res = (r && r.response) || {};
      let body = res.content; if (typeof body === "string") try { body = JSON.parse(body); } catch (e) { body = null; }
      return { ok: res.status === 200, status: res.status || 0, body: body && typeof body === "object" ? body : {} };
    } catch (e) { return { ok: false, status: 0, body: {}, missing: !!e && /not.?found/i.test(`${e.code} ${e.message}`) }; }
  }
  _why(r, fallback) { return r.missing ? "Not set up in Home Assistant" : r.status === 409 ? "Live video is not ready yet" : fallback; }
  // the <video> inside ha-camera-stream: set in the tap itself, iOS refuses sound switched on later
  _pic() { // ha-camera-stream can hold an empty player next to the playing one: take the one with a picture
    const q = [this.$(".stream")], seen = [];
    while (q.length) { const n = q.shift(); if (!n) continue; if (/^(VIDEO|IMG|CANVAS)$/.test(n.tagName)) seen.push(n); q.push(...(n.children || []), ...(n.shadowRoot ? n.shadowRoot.children : [])); }
    const w = (e) => e.videoWidth || e.naturalWidth || e.width || 0;
    return seen.sort((a, b) => w(b) - w(a))[0] || null;
  }
  _mute(m) {
    try {
      const el = this.$(".stream").firstChild, v = this._pic(); if (!el) return;
      if ("muted" in el) el.muted = m;
      if (v && v.tagName === "VIDEO") v.muted = m;
    } catch (e) { /* the card never throws */ }
  }
  async _sound(on) {
    const b = this.$(".cbtn.s"); if (!b || !this._hass) return;
    this._listening = on; this._mute(!on); clearTimeout(this._soundT);
    b.setAttribute("aria-pressed", on); b.innerHTML = svg(on ? "vol" : "mute");
    const r = await this._rest("mova_listen", { on });
    if (!b.isConnected || this._listening !== on || !on) return; // the video closed, or a newer tap decides
    if (r.ok && r.body.listening !== false) { this._soundT = setTimeout(() => this._sound(false), 590000); return; } // the add-on closes the microphone after 10 min
    this._listening = false; this._mute(true); b.setAttribute("aria-pressed", false); b.innerHTML = svg("mute");
    this._note(this._why(r, "No sound from the robot"));
  }
  _talkDown() {
    const b = this.$(".cbtn.m"); if (!b || b.disabled || this._talk) return;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) { this._note(window.isSecureContext ? "Talk does not work in this browser" : "Talk needs the https address", 5000); return; }
    const t = this._talk = { parts: [] };
    b.setAttribute("aria-pressed", true); this._mute(true); // muted: the phone must not record the robot
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      const off = () => stream.getTracks().forEach((x) => x.stop());
      if (this._talk !== t) { off(); return; } // released while the browser asked for the microphone
      const rec = t.rec = new MediaRecorder(stream, { audioBitsPerSecond: 32000 }); // speech; 15 s stays far under the cap in _say
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) t.parts.push(ev.data); };
      rec.onstop = () => { off(); if (t.send) this._say(new Blob(t.parts, { type: rec.mimeType || "audio/mp4" })); };
      rec.start(500); this._note("Recording: tap again to send", 0); t.timer = setTimeout(() => this._talkUp(true), 15000); // the add-on plays 15 s at most
    }).catch(() => { if (this._talk === t) { this._talkUp(false); this._note("The microphone is not allowed", 5000); } });
  }
  _talkUp(send) {
    const t = this._talk; if (!t) return;
    this._talk = null; clearTimeout(t.timer); t.send = send;
    const b = this._root && this.$(".cbtn.m"); if (b) b.setAttribute("aria-pressed", false);
    this._mute(!this._listening);
    try { if (t.rec && t.rec.state !== "inactive") t.rec.stop(); } catch (e) { /* never throws */ }
    if (!t.rec || !send) this._note(send ? "Tap to talk" : "");
  }
  async _say(blob) {
    if (blob.size < 200) { this._note("Nothing was recorded"); return; }
    if (blob.size > 180000) { this._note("Too long to send"); return; } // as base64 it must fit Home Assistant's 256 KiB template limit
    this._note("Sending", 0);
    let audio = "";
    try { audio = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(",")[1] || ""); f.onerror = no; f.readAsDataURL(blob); }); } catch (e) { /* audio stays empty */ }
    const r = audio ? await this._rest("mova_talk", { audio, mime: blob.type }) : { ok: false, status: -1, body: {} };
    this._note(r.ok ? "Played on the robot" : this._why(r, "The robot did not play it"), 4000);
  }
  // Freeze pixels before opening the dialog. The live player keeps running.
  _frame() {
    const de = /^de\b/i.test(this._hass?.language);
    const v = this._pic();
    const w = v?.videoWidth || v?.naturalWidth || v?.width, h = v?.videoHeight || v?.naturalHeight || v?.height;
    if (!w || !h || (v.tagName === "VIDEO" && v.readyState < 2)) {
      this._note(de ? "Noch kein Bild" : "No picture yet"); return;
    }
    const cv = document.createElement("canvas"), c = cv.getContext("2d");
    cv.width = w; cv.height = h; c.drawImage(v, 0, 0, w, h);
    const sample = document.createElement("canvas"), s = sample.getContext("2d");
    sample.width = 32; sample.height = 18; s.drawImage(cv, 0, 0, 32, 18);
    const px = s.getImageData(0, 0, 32, 18).data;
    for (let i = 0; i < px.length; i += 4) if (Math.max(px[i], px[i + 1], px[i + 2]) >= 16) return cv;
    this._note(de ? "Schwarzes Bild verworfen" : "Black frame discarded", 5000);
  }

  _roomShot() {
    if (this._shot) return;
    const de = /^de\b/i.test(this._hass?.language), t = (en, german) => de ? german : en;
    const key = roomKey(this._hass, this._e.vac);
    if (!key) { this._note(t("No user or robot", "Benutzer oder Roboter fehlt")); return; }
    let frame;
    try { frame = this._frame(); }
    catch { this._note(t("Cannot read this stream", "Stream nicht lesbar")); return; }
    if (!frame) return;
    const storage = roomStore(this._hass, this._cfg);
    const mode = roomMode(this._cfg), choose = mode === "drive";
    const dialog = document.createElement("dialog");
    dialog.className = "room-shot";
    dialog.setAttribute("aria-labelledby", "room-shot-title");
    const away = t("Only when away", "Nur unterwegs"), always = t("Always", "Immer");
    dialog.innerHTML = `<h2 id="room-shot-title">${t("Use frame as background", "Livebild als Hintergrund")}</h2>
      <canvas tabindex="0" aria-label="${t("Crop, use arrow keys to pan", "Ausschnitt mit Pfeiltasten verschieben")}"></canvas>
      <p>${t("Zoom in, then drag to reframe.", "Zum Verschieben erst zoomen, dann das Bild ziehen.")}</p>
      <label><span>Zoom</span><input type="range" min="1" max="3" step=".05" value="1"></label>
      <label><span>${t("Lift shadows", "Tiefen aufhellen")}</span><input type="range" min="0" max="100" value="0"></label>
      ${choose ? `<label><span>${t("Show", "Anzeigen")}</span><select><option value="away">${away}</option><option value="always">${always}</option></select></label>`
        : `<p>${t("Editor setting", "Einstellung im Editor")} · ${mode === "always" ? always : mode === "away" ? away : mode === "scene" ? t("Dynamic station. Saves the source photo only.", "Dynamische Station. Speichert nur das Ausgangsfoto.") : t("Off. Select Drive in the editor to display this photo.", "Aus. Zur Anzeige im Editor „Drive“ wählen.")}</p>`}
      <p>${storage === "ha"
        ? t("Replaces this robot’s photo on all devices using your Home Assistant account.", "Ersetzt das Foto dieses Roboters auf allen Geräten mit deinem Home-Assistant-Konto.")
        : t("Replaces the photo in this browser only.", "Ersetzt das Foto nur in diesem Browser.")}</p>
      <p role="status"></p><footer><button type="button">${t("Cancel", "Abbrechen")}</button>
      <button type="button">${mode === "off" || mode === "scene" ? t("Save photo", "Foto speichern") : t("Apply", "Übernehmen")}</button></footer>`;
    const view = dialog.querySelector("canvas"), [zoom, lift] = dialog.querySelectorAll("input");
    const [cancel, save] = dialog.querySelectorAll("button"), select = dialog.querySelector("select");
    if (select && this._driveMode === "always") select.value = "always";
    const w = frame.width, h = frame.height;
    let x = .5, y = .5, drag;
    const render = (out = view) => {
      const z = +zoom.value, half = .5 / z;
      x = Math.max(half, Math.min(1 - half, x)); y = Math.max(half, Math.min(1 - half, y));
      out.width = Math.min(out === view ? 800 : w, Math.round(w / z));
      out.height = Math.max(1, Math.round(out.width * h / w));
      const ctx = out.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(frame, (x - half) * w, (y - half) * h, w / z, h / z, 0, 0, out.width, out.height);
      if (+lift.value) {
        const image = ctx.getImageData(0, 0, out.width, out.height), pixels = image.data;
        const lut = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 - +lift.value * .005));
        for (let i = 0; i < pixels.length; i += 4) for (let k = i; k < i + 3; k++) pixels[k] = lut[pixels[k]];
        ctx.putImageData(image, 0, 0);
      }
    };
    zoom.oninput = lift.oninput = () => render();
    view.onpointerdown = (ev) => {
      view.setPointerCapture(ev.pointerId);
      drag = { id: ev.pointerId, x, y, left: ev.clientX, top: ev.clientY };
    };
    view.onlostpointercapture = () => { drag = null; };
    view.onpointermove = (ev) => {
      if (drag?.id !== ev.pointerId) return;
      x = drag.x - (ev.clientX - drag.left) / view.clientWidth / zoom.value;
      y = drag.y - (ev.clientY - drag.top) / view.clientHeight / zoom.value;
      render();
    };
    view.onkeydown = (ev) => {
      const delta = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
      if (!delta) return;
      ev.preventDefault(); x += delta[0] * .025; y += delta[1] * .025; render();
    };
    dialog.onclose = () => { dialog.remove(); if (this._shot === dialog) this._shot = null; };
    cancel.onclick = () => dialog.close();
    dialog.oncancel = (e) => { if (save.disabled) e.preventDefault(); };
    save.onclick = async () => {
      if (save.disabled) return;
      save.disabled = cancel.disabled = true;
      const show = select?.value || (mode === "always" ? "always" : "away");
      try {
        const out = document.createElement("canvas"); render(out);
        const file = await new Promise((resolve) => out.toBlob(resolve, "image/jpeg", .93));
        if (!dialog.open || key !== roomKey(this._hass, this._e.vac)) return;
        if (!file) throw Error();
        await saveRoom(this._hass, this._e.vac, storage, file, show,
          () => dialog.open && key === roomKey(this._hass, this._e.vac) && storage === roomStore(this._hass, this._cfg));
        if (dialog.open) { dialog.close(); this._note(t("Room photo saved", "Raumfoto gespeichert")); }
      } catch {
        dialog.querySelector("[role=status]").textContent = storage === "ha" ? t("Could not save to HA.", "Speichern in HA fehlgeschlagen.") : t("Could not save in this browser.", "Lokales Speichern fehlgeschlagen.");
        save.disabled = cancel.disabled = false;
      }
    };
    render();
    this._shot = dialog;
    this._root.append(dialog);
    dialog.showModal();
  }

  // a frame of the playing video, as the vendor app does. Everything up to share() runs inside the tap: iOS opens
  // the share sheet (Save Image) only from the tap itself. Never camera.snapshot: it opens a second pull, and
  // the robot answers one at a time.
  _photo() {
    try {
      const frame = this._frame(); if (!frame) return;
      const url = frame.toDataURL("image/jpeg", 0.92), bin = atob(url.split(",")[1]), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const d = new Date(), p = (n) => String(n).padStart(2, "0");
      const name = `mova-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
      const file = new File([bytes], name, { type: "image/jpeg" });
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) { // phones and tablets; a desktop downloads
        navigator.share({ files: [file] }).then(() => this._note("Photo saved"), (e) => this._note(e && e.name === "AbortError" ? "" : "Photo not saved"));
        return;
      }
      const a = document.createElement("a"); a.href = url; a.download = name; a.click();
      this._note("Photo saved to your downloads");
    } catch (e) { this._note("Photo not saved"); }
  }

  // ---------- care + shortcuts ----------
  // two taps, because a reset cannot be undone; only parts whose reset button is enabled in Home Assistant
  _rst(k) {
    const s = this.sv(k + "_rst");
    if (!this.online || s === undefined || s === "unavailable") return "";
    return this._pend["rst:" + k] ? "send" : this._arm && this._arm.k === k ? "arm" : "idle";
  }
  _careReset(k) {
    const a = this._arm;
    if (a && a.k === k) {
      if (Date.now() - a.t < 500) return; // a double-click is not a confirmation
      clearTimeout(this._armT); this._arm = null;
      this.call("rst:" + k, "button", "press", {}, { entity_id: this._e[k + "_rst"] });
    } else {
      clearTimeout(this._armT); this._arm = { k, t: Date.now() };
      this._armT = setTimeout(() => { this._arm = null; this._carePane(); }, 5000);
    }
    this._carePane();
    const b = this.$(`.nrst[data-k="${k}"]`); if (b) b.focus({ preventScroll: true });
  }
  _carePane() {
    const rings = CARE.map(([k, n, act]) => ({ k, n, act, v: this.num(k), h: this.num(k + "_h"), rst: this._rst(k) }));
    const rk = JSON.stringify(rings);
    if (rk !== this._ringsKey) {
      this._ringsKey = rk;
      this.$(".rings").innerHTML = rings.map(({ n, v, h }) => {
        const c = v == null ? "var(--label3)" : v >= 70 ? "var(--green)" : v >= 40 ? "#C7D63A" : "var(--amber)";
        return `<div><div class="ring"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="bgc" cx="30" cy="30" r="25"/><circle cx="30" cy="30" r="25" stroke="${c}" stroke-dasharray="${((v || 0) / 100 * 157.08).toFixed(1)} 200"/></svg><b class="t">${v == null ? "–" : Math.round(v) + "<u>%</u>"}</b></div><div class="rname t">${n}</div><div class="rhrs t">${h == null ? "&nbsp;" : Math.round(h) + " h"}</div></div>`;
      }).join("");
      const low = rings.filter((r) => r.v != null).sort((a, b) => a.v - b.v).slice(0, 2);
      const items = (this.attr("maint", "items") || []).map((i) => typeof i === "string" ? i : i && (i.name || i.item)).filter(Boolean);
      this.$(".nlist:not(.washset)").innerHTML = items.map((i) => `<div class="lg panel nrow"><i class="dot" style="background:var(--amber);color:var(--amber)"></i><div class="t"><b>${esc(nice(String(i).replace(/_/g, " ")))}</b><small>Reported by the robot</small></div></div>`).join("")
        + low.map((r) => { const c = r.v >= 70 ? "var(--green)" : r.v >= 40 ? "#C7D63A" : "var(--amber)"; return `<div class="lg panel nrow"><i class="dot" style="background:${c};color:${c}"></i><div class="t"><b>${r.act}</b><small>${r.n} at ${Math.round(r.v)} %${r.h != null ? ` · about ${Math.round(r.h)} h of use left` : ""}</small></div>${r.rst ? `<button class="nrst t ${r.rst}" data-act="creset" data-k="${r.k}" aria-label="${r.rst === "arm" ? "Tap again to reset" : "Reset"}: ${r.n}">${r.rst === "arm" ? "Tap again" : r.rst === "send" ? "Resetting" : "Reset"}</button>` : ""}</div>`; }).join("");
    }
    const tiles = [["clean_water_tank_status", "Clean water"], ["dirty_water_tank_status", "Dirty water"], ["dust_bag_status", "Dust bag"], ["detergent_status", "Detergent"], ["mop_pad", "Mop pads"]]
      .filter(([k]) => !this._plumbed || !k.endsWith("_water_tank_status"))
      .map(([k, n]) => { const [w, look] = this._look(k); return `<div class="lg panel stile ${look === "ok" ? "" : look === "off" ? "off" : "warn"}"><b class="t"><i></i>${esc(w)}</b><span class="t">${n}</span></div>`; }).join("");
    if (tiles !== this._tilesKey) { this._tilesKey = tiles; this.$(".stiles").innerHTML = tiles; }
    this.$(".lastc").innerHTML = this._lastClean();
    this._washRows();
  }
  _washRows() {
    if (WASH.some(([k]) => this._pend["wash:" + k])) return; // sending: the picker keeps the choice until the robot's answer
    const rows = WASH.filter(([k]) => this.ok(k)).map(([k, d, n]) => {
      const v = this.sv(k), a = (x) => this.attr(k, x);
      let opts;
      if (d === "switch") opts = [["on", "On"], ["off", "Off"]];
      else if (d === "select") opts = (a("options") || []).map((o) => [o, o.charAt(0).toUpperCase() + o.slice(1).replace(/_/g, " ")]);
      else {
        const lo = +a("min"), hi = +a("max"), step = +a("step") || 1, unit = a("unit_of_measurement") || "", all = new Set([+v]);
        for (let i = lo; i <= hi && all.size < 200; i += step) all.add(i);
        opts = [...all].sort((x, y) => x - y).map((o) => [String(o), `${o} ${unit}`]);
      }
      const now = d === "number" ? String(+v) : v;
      return `<div class="lg panel nrow"><div class="t"><b>${n}</b></div><select data-k="${k}" aria-label="${n}">${opts.map(([o, t]) => `<option value="${esc(o)}"${o === now ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
    }).join("");
    if (rows === this._washKey) return;
    this._washKey = rows; this.$(".washset").innerHTML = rows; this.$(".washbox").hidden = !rows;
  }
  _setWash(k, v) {
    const d = WASH.find((w) => w[0] === k)[1], to = { entity_id: this._e[k] };
    this._washKey = null; // drawn again from the entity once the answer is in, so a refused change does not stay on screen
    if (d === "switch") this.call("wash:" + k, "switch", "turn_" + v, {}, to);
    else if (d === "select") this.call("wash:" + k, "select", "select_option", { option: v }, to);
    else this.call("wash:" + k, "number", "set_value", { value: +v }, to);
  }
  _shortcuts() {
    const list = this.attr("shortcuts", "shortcuts"), sch = this.attr("schedules", "schedules");
    const on = this.online;
    const html = Array.isArray(list) && list.length ? list.map((s) => `<div class="lg panel scrow"><div class="sct t"><b>${esc(s.name || `Shortcut ${s.id}`)}</b><small>${s.running ? "Running now" : "Saved on the robot"}</small></div><button class="lg round play${this._pend["run:" + s.id] ? " sending" : ""}" data-act="run" data-id="${+s.id}" aria-label="Run ${esc(s.name || "shortcut")}"${on ? "" : " disabled"}>${svg("play", 20, "width:18px;height:18px")}</button></div>`).join("")
      : `<div class="lg panel empty"><b class="t">No shortcuts yet</b><span class="t">Shortcuts are created on the add-on's map page. They show up here to run with one tap.</span></div>`;
    const n = Array.isArray(sch) ? sch.length : 0;
    const shtml = `${svg("clock")}<span>Schedule: <b>${n ? `${n} set` : "none set"}</b></span><svg class="g chev" viewBox="0 0 20 20" style="width:15px;height:15px" aria-hidden="true">${ICON.chev}</svg>`;
    const key = html + shtml;
    if (key !== this._shortsKey) { this._shortsKey = key; this.$$(".shlist").forEach((e) => { e.innerHTML = html; }); this.$$(".sched").forEach((e) => { e.innerHTML = shtml; }); }
    this._skRender();
  }

  // ---------- cleaning schedules: list, switch, delete, and a form for whole house, rooms and shortcut ----------
  _skList() { const s = this.attr("schedules", "schedules"); return Array.isArray(s) ? s : []; }
  _skShort(id) { const l = this.attr("shortcuts", "shortcuts"), s = Array.isArray(l) && l.find((x) => +x.id === +id); return s ? s.name || `Shortcut ${id}` : `Shortcut ${id}`; }
  _skRender() {
    const open = !!this._skOpen, list = this._skList(), on = this.online, busy = this._skBusy, f = this._skf;
    const plan = (this._robM() || { rooms: [] }).rooms.filter((r) => r.id > 0);
    const key = JSON.stringify([open, list, on, busy, f, this._skMsg, this._skArm, plan.map((r) => [r.id, r.name]), this.attr("shortcuts", "shortcuts")]);
    if (key === this._skKey) return;
    this._skKey = key;
    this.$$(".sched").forEach((b) => b.setAttribute("aria-expanded", open));
    let html = "";
    if (open) {
      const dis = on && !busy ? "" : " disabled";
      html = list.map((d) => {
        const [title, sub] = schedLine(d, (id) => this.roomName(id), (id) => this._skShort(id)), id = d.id, has = typeof id === "number";
        const sw = has && d.enable !== 3 ? `<button class="sw${busy === "on:" + id ? " sending" : ""}" role="switch" aria-checked="${!!d.enabled}" data-act="skon" data-id="${id}" data-on="${!d.enabled}" aria-label="Schedule ${esc(title)}"${dis}></button>` : "";
        const ed = has && schedFromEntry(d) ? `<button class="skb" data-act="skedit" data-id="${id}" aria-label="Change schedule ${esc(title)}"${dis}>${svg("edit")}</button>` : "";
        const arm = this._skArm === id;
        const del = has ? `<button class="skb${arm ? " arm" : ""}${busy === "del:" + id ? " sending" : ""}" data-act="skdel" data-id="${id}" aria-label="${arm ? "Tap again to delete" : "Delete"} schedule ${esc(title)}"${dis}>${svg("trash")}</button>` : "";
        return `<div class="lg panel skrow${d.enabled ? "" : " off"}"><div class="sct t"><b>${esc(title)}</b><small>${esc(sub)}</small></div>${sw}${ed}${del}</div>`;
      }).join("");
      if (!list.length) html += `<div class="skn">No cleaning schedules on the robot.</div>`;
      html += f ? this._skForm(f, dis) : list.length < 10 ? `<button class="lg cap skadd" data-act="sknew"${dis}>${svg("plus")}<span>New schedule</span></button>` : `<div class="skn">The robot keeps at most 10 schedules.</div>`;
      html += `<div class="skn" role="status">${esc(this._skMsg || "")}</div>`;
    }
    // keep the focus on the same control across the redraw (the form is drawn in two panes, one shown)
    const a = this._root.activeElement, fk = a && a.closest && a.closest(".sk") ? a.dataset.fk : null, pane = fk ? a.closest(".sk") : null;
    this.$$(".sk").forEach((e) => { e.innerHTML = html; });
    if (pane) { const back = pane.querySelector(`[data-fk="${fk}"]`); if (back) back.focus(); }
  }
  _skSel(fk, label, opts, v, dis) {
    const all = typeof v === "number" && !opts.some(([n]) => n === v) ? [...opts, [v, skLabel([], v)]] : opts;
    return `<label><span>${label}</span><select data-fk="${fk}"${dis}>${all.map(([n, l]) => `<option value="${n}"${n === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  }
  _skForm(f, dis) {
    const kinds = [["house", "Whole house"], ...(this._M ? [["rooms", "Rooms"]] : []), ["shortcut", "Shortcut"]];
    const chips = (act, items, on) => `<div class="chips">${items.map(([v, l]) => `<button class="chip" data-act="${act}" data-v="${v}" data-fk="${act}:${v}" aria-pressed="${on(v)}"${dis}>${esc(l)}</button>`).join("")}</div>`;
    let h = `<div class="lg panel skf t"><b>${f.id == null ? "New schedule" : "Change schedule"}</b>`;
    if (f.id == null) h += chips("skkind", kinds, (v) => v === f.kind);
    h += `<label><span>Time</span><input type="time" data-fk="time" value="${esc(f.time)}"${dis}></label>`;
    h += `<div class="skl"><span>Days</span><small>${f.days.length ? "" : "None ticked: once"}</small></div>` + chips("skday", SK_DAYS.map((d, i) => [i, d]), (i) => f.days.includes(+i));
    if (f.kind === "house") {
      const s = f.house;
      h += this._skSel("house.suction", "Suction", SK_SUCTION, s.suction, dis) + this._skSel("house.clean_type", "Cleaning", SK_HOUSE, s.clean_type, dis)
        + this._skSel("house.water", "Water", SK_WATER, s.water, dis) + this._skSel("house.times", "Passes", SK_PASSES, s.times, dis)
        + this._skSel("house.route", "Route", SK_ROUTE, s.route, dis);
    } else if (f.kind === "rooms") {
      const plan = (this._robM() || { rooms: [] }).rooms.filter((r) => r.id > 0).map((r) => [r.id, r.name]), ids = plan.map(([id]) => id);
      const gone = f.pick.filter((id) => !ids.includes(id)); // rooms of the entry the plan does not have: kept, shown by id
      h += `<div class="skl"><span>Rooms</span><small>In the order ticked</small></div>` + chips("skroom", [...plan, ...gone.map((id) => [id, `Room ${id}`])], (id) => f.pick.includes(+id));
      const mixed = f.rooms.length > 1 && SK_SET.some((k) => f.rooms.some((r) => r[k] !== f.rooms[0][k]));
      if (mixed) h += `<small>The rooms have their own settings. A setting changed here applies to every ticked room.</small>`;
      const s = f.set;
      h += this._skSel("set.suction", "Suction", SK_SUCTION, s.suction, dis) + this._skSel("set.clean_type", "Cleaning", SK_ROOM, s.clean_type, dis)
        + this._skSel("set.water", "Water", SK_WATER, s.water, dis) + this._skSel("set.times", "Passes", SK_PASSES, s.times, dis)
        + this._skSel("set.route", "Route", SK_ROUTE, s.route, dis);
    } else {
      const l = this.attr("shortcuts", "shortcuts"), sc = (Array.isArray(l) ? l : []).filter((s) => Number.isInteger(+s.id)).map((s) => [+s.id, s.name || `Shortcut ${s.id}`]);
      if (f.shortcut != null && !sc.some(([id]) => id === f.shortcut)) sc.push([f.shortcut, `Shortcut ${f.shortcut} (not on the robot)`]);
      h += sc.length ? this._skSel("shortcut", "Shortcut", f.shortcut == null ? [[-1, "Choose…"], ...sc] : sc, f.shortcut == null ? -1 : f.shortcut, dis)
        : `<small>No shortcuts on the robot. They are made on the add-on's map page.</small>`;
    }
    h += `<label><span>Enabled</span><button class="sw" role="switch" data-act="skenabled" data-fk="enabled" aria-checked="${!!f.enabled}" aria-label="Enabled"${dis}></button></label>`;
    h += `<div class="skacts"><button class="lg cap" data-act="skcancel" data-fk="cancel">Cancel</button><button class="lg cap tint${this._skBusy === "save" ? " sending" : ""}" data-act="sksave" data-fk="save"${dis}>Save</button></div></div>`;
    return h;
  }
  _skClick(act, b) {
    const f = this._skf, id = +b.dataset.id;
    switch (act) {
      case "sk": this._skOpen = !this._skOpen; if (!this._skOpen) { this._skf = null; this._skArm = null; } this._skMsg = ""; break;
      case "sknew": this._skf = skNew(); this._skMsg = ""; break;
      case "skedit": { const d = this._skList().find((x) => x.id === id), g = d && schedFromEntry(d); if (g) { this._skf = g; this._skMsg = ""; } break; }
      case "skcancel": this._skf = null; this._skMsg = ""; break;
      case "skkind": if (f) f.kind = b.dataset.v; break;
      case "skday": if (f) { const i = +b.dataset.v; f.days = f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i]; } break;
      case "skroom": if (f) { const r = +b.dataset.v; f.pick = f.pick.includes(r) ? f.pick.filter((x) => x !== r) : [...f.pick, r]; } break;
      case "skenabled": if (f) f.enabled = !f.enabled; break;
      case "skon": this._skSend("mova_schedule_enable", { id, enabled: b.dataset.on === "true" }, "on:" + id, b.dataset.on === "true" ? "Schedule switched on." : "Schedule switched off."); return;
      case "skdel":
        if (this._skArm !== id) { this._skArm = id; clearTimeout(this._skArmT); this._skArmT = setTimeout(() => { this._skArm = null; this._skRender(); }, 4000); break; }
        this._skArm = null; this._skSend("mova_schedule_delete", { id }, "del:" + id, "Schedule deleted."); return;
      case "sksave": {
        if (!f) return;
        const why = !/^\d\d:\d\d$/.test(f.time || "") ? "Choose a time." : f.kind === "rooms" && !f.pick.length ? "Tick at least one room."
          : f.kind === "shortcut" && f.shortcut == null ? "Choose a shortcut." : "";
        if (why) { this._skMsg = why; break; }
        this._skSend("mova_schedule", schedBody(f), "save", f.id == null ? "Schedule saved on the robot." : "Schedule changed.", true); return;
      }
    }
    this._skRender();
  }
  _skChange(el) {
    const f = this._skf, fk = el.dataset.fk; if (!f || !fk) return;
    if (fk === "time") { f.time = el.value; return; } // no redraw: the field keeps its own value
    const v = +el.value;
    if (fk === "shortcut") f.shortcut = v >= 0 ? v : null;
    else if (fk.startsWith("house.")) f.house[fk.slice(6)] = v;
    else if (fk.startsWith("set.")) { const k = fk.slice(4); f.set[k] = v; if (!f.touched.includes(k)) f.touched.push(k); }
    this._skRender();
  }
  // one write through Home Assistant at a time; the list follows when the add-on has read the robot's list back
  async _skSend(name, body, busy, done, closes) {
    if (this._skBusy || !this._hass) return;
    this._skBusy = busy; this._skMsg = "Sending to the robot…"; this._skRender();
    const robot = this.attr("schedules", "robot"), r = await this._rest(name, robot ? { body, robot } : { body }); // the robot whose list is shown
    this._skBusy = null;
    if (r.ok) { this._skMsg = done; if (closes) this._skf = null; }
    else this._skMsg = this._skWhy(r);
    this._skRender();
  }
  _skWhy(r) {
    if (r.missing) return "Not set up in Home Assistant: add the package docs/ha/mova_schedules.yaml.";
    if (!r.status) return "Home Assistant did not send it.";
    const e = typeof r.body.error === "string" ? r.body.error : `HTTP ${r.status}`;
    return `Not done: ${e}.` + (typeof r.body.before === "string" ? " The add-on kept a copy of the list from before." : "");
  }
}

if (!customElements.get("mova-glass-card")) {
  customElements.define("mova-glass-card-editor", MovaGlassEditor);
  customElements.define("mova-glass-card", MovaGlassCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "mova-glass-card", name: "MOVA Glass Card", preview: false,
    description: "MOVA Local · MOVA and Dreame robots, station, maps, live camera and care.",
    getEntitySuggestion: (hass, entityId) => movaVacuum(hass, entityId)
      ? { config: { type: "custom:mova-glass-card", ...glassDefaults(hass, [entityId]) } } : null,
  });
  console.info(`%c MOVA-GLASS-CARD %c ${VERSION} `, "color:#fff;background:#0A84FF;font-weight:700", "color:#0A84FF;background:#fff");
}
