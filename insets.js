/* Landmark positions are diagrammatic. Official plans provide full access
   routes, gate details, trail junctions and distances. */
(() => {
  const maps = {
    'Osaka Castle': [
      'https://www.osakacastle.net/pdf/access/park_map_en.pdf',
      '<path d="M38 30 L165 16 207 32 291 28 322 64 301 128 236 152 107 143 47 122Z" fill="#c9cbca"/><path d="M47 37 L164 24 207 40 282 35 312 66 295 122 234 144 108 136 55 117Z" fill="#eeeee9"/><path d="M156 44 L211 39 245 62 238 102 185 119 148 96Z" fill="#c9cbca"/><path d="M164 50 L209 46 237 65 231 97 185 112 156 92Z" fill="#f9f8f3"/><path d="M70 62 Q120 45 138 66 L131 104 78 115Z" fill="#dbddcf"/>',
      [
        [97,105,'西の丸庭園','Nishinomaru Garden','The western enclosure gives a broad view of the tower above the trees. Check the garden’s admission and opening hours separately.'],
        [176,109,'桜門','Sakuramon Gate','Walk through the gate and look for the enormous face of the Takoishi stone in the inner enclosure.'],
        [192,64,'天守閣','Castle tower','The tower houses a museum. From outside, compare the bright upper storeys with the stone walls at their base.'],
        [273,78,'梅林','Plum grove','East of the inner moat, plum trees make a quieter detour. Bloom timing varies by variety and weather.']
      ]
    ],
    "Expo '70 Commemorative Park": [
      'https://www.expo70-park.jp/languages/english/maps-3/',
      '<path d="M27 100 Q22 49 77 36 L151 27 207 17 306 28 330 62 304 103 221 134 146 149 78 139Z" fill="#e1e2da"/><path d="M84 44 Q145 14 281 31 L272 56 Q180 65 113 65Z" fill="#cdd1c3"/><path d="M170 37 Q190 31 221 38 Q212 47 185 44Z" fill="#b7bfbb"/><path d="M90 129 Q138 110 181 106 T286 90 M190 133 L188 82 155 58" stroke="#fff" stroke-width="7" fill="none"/>',
      [
        [188,108,'太陽の塔','Tower of the Sun','Taro Okamoto created the tower for Expo ’70. Walk round the back to see a face that is hidden from the main approach.'],
        [138,61,'国立民族学博物館','National Museum of Ethnology','Material culture, music and everyday objects fill the galleries. Give the museum its own block of time.'],
        [210,37,'日本庭園','Japanese Garden','The garden traces changes in Japanese garden design. Follow one pond slowly and look back from the far bank.'],
        [252,106,'EXPO’70パビリオン','Expo ’70 Pavilion','The former Steel Pavilion preserves a link to the original exposition. Check exhibitions before coming.']
      ]
    ],
    'Daisen Park': [
      'https://www.city.sakai.lg.jp/kurashi/koen/shokai/daisen_flb.files/EN_260601.pdf',
      '<path d="M36 97 Q34 49 95 34 L196 24 262 43 306 75 294 126 197 144 106 139Z" fill="#e0e2d8"/><path d="M43 88 Q62 50 113 48 L116 113 Q96 128 54 114Z" fill="#cbd0c1"/><path d="M66 88 Q73 62 96 65 Q104 86 87 105 Q63 108 66 88Z" fill="#aebbb5"/><path d="M266 14 Q217 -12 172 4 L177 27 257 42Z" fill="#c6cbc1"/><path d="M272 38 Q228 64 188 83 T81 117" stroke="#fff" stroke-width="8" fill="none"/>',
      [
        [75,83,'日本庭園','Japanese Garden','Kinsaku Nakane designed a stroll garden around a pond. The changing angles of the water’s edge are part of the design.'],
        [189,93,'堺市博物館','Sakai City Museum','Look for the archaeology of the Mozu burial mounds before seeing the great moat outside.'],
        [248,37,'仁徳天皇陵古墳','Mausoleum viewing area','The view here is from outside the moat. The famous keyhole shape is easier to understand after seeing a plan in the museum.']
      ]
    ],
    'Nagai Botanical Garden': [
      'https://botanical-garden.nagai-park.jp/botanical/wp-content/uploads/2025/12/942fd8b7b35e749ef77a013d85b7836f-1.pdf',
      '<path d="M33 70 Q43 37 105 31 L233 19 313 42 320 112 280 137 102 145 47 121Z" fill="#e1e3d9"/><path d="M93 84 Q85 60 123 51 Q150 40 181 60 T236 66 Q259 76 246 92 Q226 108 180 99 T121 107 Q96 109 93 84Z" fill="#bfc7c3"/><path d="M72 102 Q75 38 138 39 T254 55 Q297 67 271 107 Q237 133 185 117 T87 125Z" stroke="#fafaf6" stroke-width="5" fill="none"/>',
      [
        [70,119,'正門','Main gate','Use the daytime garden entrance information before setting off. Daytime admission and evening events have different arrangements.'],
        [156,79,'大池','Great Pond','Follow the pond edge for views across the garden. Stop at a bend where reflections frame the trees on the opposite bank.'],
        [279,90,'竹笹見本園','Bamboo collection','The bamboo collection on the eastern side makes a good contrast to the open pond. Look for differences in the stems and leaves.']
      ]
    ],
    'Hoshida Park': [
      'https://o-wonderforest.com/hoshida/hoshida/media-download/2532/a6e86c90e6466d8f/',
      '<path d="M0 68 Q42 17 103 29 T232 22 Q300 -1 360 28 V160 H0Z" fill="#dce0d6"/><g fill="none" stroke="#bfc5b9"><path d="M-20 129 Q55 22 100 45 T230 39 Q303 4 380 45 M-18 140 Q52 32 100 55 T233 50 Q310 14 380 57 M-10 150 Q54 42 104 65 T234 61 Q311 27 380 68 M0 161 Q57 54 107 76 T239 73 Q316 41 390 81"/></g><path d="M44 121 C75 124 75 97 115 101 S170 70 187 82 S241 65 258 59 300 36 315 40" fill="none" stroke="#fff" stroke-width="5"/>',
      [
        [54,120,'森林鉄道風歩道橋','Forest boardwalk','The timber approach follows the valley. Listen for the stream before the climb.'],
        [122,99,'ピトンの小屋','Piton Hut','This is the visitor information stop beside the climbing wall. Check current trail and bridge access here.'],
        [221,74,'星のブランコ','Hoshi no Buranko','The suspension bridge crosses the wooded valley. Pause at the ends for a look at how it is anchored.'],
        [298,49,'展望台','Forest lookout','From the lookout the bridge becomes a line across the canopy. Use posted trail signs for the return.']
      ]
    ]
  };

  const style = document.createElement('style');
  style.textContent = `
    .landmark-inset{border-top:1px solid #aaa99e;margin:22px 0;padding-top:18px;color:#232521}
    .landmark-inset h3{font:500 24px/1.15 Georgia,serif;margin:0 0 6px}
    .landmark-inset .inset-caption{font:11px/1.45 system-ui;margin:0 0 8px;color:#5a5d54}
    .inset-plate{position:relative;aspect-ratio:360/160;border:1px solid #c8c9c1;background:#f7f7f1;overflow:hidden}
    .inset-plate svg{width:100%;height:100%;display:block}
    .landmark-inset button.inset-pin{position:absolute;transform:translate(-50%,-50%);width:30px;height:30px;min-width:0;min-height:0;line-height:1;border:1px solid #242620;background:#fff;color:#222;padding:0;border-radius:100%;font:600 12px system-ui;box-shadow:0 0 0 3px #fff9;cursor:pointer}
    .landmark-inset button.inset-pin[aria-pressed=true]{background:#22241f;color:#fff}
    .landmark-inset button:focus-visible{outline:2px solid #222;outline-offset:4px}
    .inset-readout{padding:12px 0 8px;min-height:72px}.inset-readout strong{font:600 15px system-ui}.inset-readout small{font:12px system-ui;color:#555;margin-left:6px}
    .landmark-inset .inset-readout p{margin:5px 0;font:14px/1.5 system-ui;color:#42443e}.landmark-inset a{font:12px system-ui}
  `;
  document.head.append(style);

  window.landmarkInset = place => {
    const name = (place?.name || '').replace(/[’‘]/g, "'");
    const guide = maps[name];
    if (!guide) return null;
    const [url, drawing, points] = guide;
    const section = document.createElement('section');
    section.className = 'landmark-inset';
    section.innerHTML = '<h3>Around the grounds</h3><p class="inset-caption">Select a numbered landmark. Schematic / not to scale.</p><div class="inset-plate"><svg aria-hidden="true" viewBox="0 0 360 160">'+drawing+'</svg></div><div class="inset-readout" aria-live="polite"><strong></strong><small lang="ja"></small><p></p></div><a target="_blank" rel="noopener">Official grounds map ↗</a>';
    const plate = section.querySelector('.inset-plate');
    const readout = section.querySelector('.inset-readout');
    const buttons = points.map(([x,y,jp,label,note],index) => {
      const button = document.createElement('button');
      button.type='button';
      button.className='inset-pin';
      button.style.left=(x/360*100)+'%';
      button.style.top=(y/160*100)+'%';
      button.textContent=index+1;
      button.setAttribute('aria-label',(index+1)+'. '+label);
      button.title=label;
      button.addEventListener('click',() => {
        for(const pin of buttons) pin.setAttribute('aria-pressed', String(pin===button));
        readout.querySelector('strong').textContent=label;
        readout.querySelector('small').textContent=jp;
        readout.querySelector('p').textContent=note;
      });
      plate.append(button);
      return button;
    });
    section.querySelector('a').href=url;
    buttons[0].click();
    return section;
  };
})();
