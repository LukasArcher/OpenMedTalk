import { Circle, G, Path } from 'react-native-svg';

const arm =
  'M58 87 C46 87 40 98 39 112 L37 144 C35 154 31 162 29 175 L22 207 L19 218 L12 225 L6 233 Q5 238 9 236 L16 230 L11 245 Q10 250 14 247 L21 234 L17 250 Q17 254 21 251 L27 235 L24 248 Q24 252 28 248 L33 232 Q35 227 32 221 L31 216 C34 205 39 194 43 181 L48 163 Q51 153 51 139 L55 115 L63 100 Z';
const body =
  'M89 57 Q91 68 86 75 C80 80 67 82 57 86 Q50 92 53 109 C58 128 61 145 60 160 C58 173 55 185 57 203 C58 220 63 238 68 254 C73 269 76 279 76 290 C74 302 73 314 76 329 L81 354 Q84 364 81 374 C78 381 72 386 71 392 Q71 399 78 399 L86 397 Q91 396 92 391 C92 386 87 378 88 368 L91 336 C93 319 94 306 94 293 L98 251 Q100 239 100 229 Q100 239 102 251 L106 293 C106 306 107 319 109 336 L112 368 C113 378 108 386 108 391 Q109 396 114 397 L122 399 Q129 399 129 392 C128 386 122 381 119 374 Q116 364 119 354 L124 329 C127 314 126 302 124 290 C124 279 127 269 132 254 C137 238 142 220 143 203 C145 185 142 173 140 160 C139 145 142 128 147 109 Q150 92 143 86 C133 82 120 80 114 75 Q109 68 111 57 Z';
const head =
  'M84 43 C82 36 82 31 83 24 C84 14 90 8 100 8 C110 8 116 14 117 24 C118 31 118 36 116 43 L114 51 Q110 62 100 64 Q90 62 86 51 Z';
const ear = 'M83 36 Q77 32 79 42 Q80 49 85 49 M81 39 L82 45';
const handDetail =
  'M21 218 Q26 219 30 222 M21 228 L24 224 M17 236 L20 228 M24 237 L27 229 M29 238 L31 231 M39 157 Q42 159 46 158';
const footDetail =
  'M80 374 Q84 372 88 375 M73 390 Q76 387 79 390 L79 397 M80 388 Q84 386 85 390 L85 395 M86 387 Q89 387 90 391 M78 383 L80 378';
const backHandDetail = 'M24 218 L20 230 M27 221 L25 233 M30 224 L29 235 M39 157 Q42 160 46 158';
const heelDetail = 'M80 374 Q84 372 88 375 M77 383 Q82 379 87 383 M75 394 Q81 398 88 393';

export function AnatomyFigure({
  view,
  fill,
  stroke,
  detail,
}: {
  view: 'front' | 'back';
  fill: string;
  stroke: string;
  detail: string;
}) {
  return (
    <G strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round">
      <G fill={fill} stroke={stroke}>
        <Path d={arm} />
        <Path d={arm} transform="translate(200 0) scale(-1 1)" />
        <Path d={body} />
        <Path d={head} />
        <Path d={ear} fill="none" />
        <Path d={ear} transform="translate(200 0) scale(-1 1)" fill="none" />
      </G>
      <G fill="none" stroke={detail} strokeWidth={0.7}>
        <Path d={view === 'front' ? handDetail : backHandDetail} />
        <Path
          d={view === 'front' ? handDetail : backHandDetail}
          transform="translate(200 0) scale(-1 1)"
        />
        <Path d={view === 'front' ? footDetail : heelDetail} />
        <Path
          d={view === 'front' ? footDetail : heelDetail}
          transform="translate(200 0) scale(-1 1)"
        />
        {view === 'front' ? (
          <>
            <Path d="M88 30 Q92 28 96 31 M104 31 Q108 28 112 30 M89 35 Q92 33 95 35 M105 35 Q108 33 111 35 M100 35 L97 44 Q100 46 103 44 M94 52 Q100 50 106 52 M96 55 Q100 56 104 55 M91 69 L96 79 M109 69 L104 79 M64 87 Q79 85 95 89 M105 89 Q121 85 136 87 M61 111 Q74 121 94 117 M106 117 Q126 121 139 111 M67 143 Q73 132 82 128 M133 143 Q127 132 118 128 M64 185 Q75 194 82 208 Q86 216 94 218 M136 185 Q125 194 118 208 Q114 216 106 218 M94 222 L100 229 L106 222 M77 283 Q82 280 88 285 M78 295 Q83 299 88 294 M112 285 Q118 280 123 283 M112 294 Q117 299 122 295 M82 307 L85 343 M118 307 L115 343" />
            <Circle cx={92} cy={35} r={0.8} fill={detail} />
            <Circle cx={108} cy={35} r={0.8} fill={detail} />
            <Path d="M99 159 Q97 162 100 163 Q103 162 101 159" />
          </>
        ) : (
          <Path d="M91 66 Q100 70 109 66 M100 81 L100 176 M70 101 Q78 105 80 119 L91 128 M130 101 Q122 105 120 119 L109 128 M73 174 Q84 169 94 178 M106 178 Q116 169 127 174 M62 207 Q80 222 100 212 Q120 222 138 207 M100 193 L100 212 M77 288 Q82 292 90 288 M110 288 Q118 292 123 288 M81 308 Q85 324 85 340 M119 308 Q115 324 115 340 M84 352 L85 370 M116 352 L115 370" />
        )}
      </G>
    </G>
  );
}
