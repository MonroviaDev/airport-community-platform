export function MarketIcon({ name, size = 20 }) {
  const paths = {
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    arrow: <path d="m9 18 6-6-6-6"/>,
    message: <path d="M20 11a8 8 0 0 1-8 8H5l1.5-4A8 8 0 1 1 20 11Z"/>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m8.5 11.5 2.5 2.5 4.5-5"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function AirportArt() {
  return <svg className="airport-art" viewBox="0 0 440 200" fill="none" aria-hidden="true">
    <circle cx="330" cy="64" r="43" fill="#E5B66D" opacity=".86"/>
    <path d="M18 155Q90 138 160 148T310 146T440 147V200H18Z" fill="#315E63"/>
    <g stroke="#A9C8BE" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M35 143 108 126 204 129 282 143 409 143 409 166 35 166Z" fill="#497479"/>
      <path d="m35 143 111-7 136 7m-235 8h345m-334 8h338"/>
      {Array.from({length:22},(_,i)=><path key={i} d={`M${53+i*15} 150v15`} opacity=".7"/>)}
      <path d="m113 128 7-59h23l8 60" fill="#547D80"/>
      <path d="m108 69 4-15 31-1 7 16-8 7h-28Z" fill="#72928D"/>
      <path d="m111 54 34-2-5-5-24 1Z" fill="#9DB8A8"/>
      <path d="M117 57v11m8-12v12m8-12v12m8-12v12M130 47V35"/>
      <path d="m232 111 40-3 30-18 7 1-17 17 44 1 19-8 5 1-12 13-61 4-41-3Z" fill="#B8CFC0"/>
      <path d="m265 113 22 14 8-1-14-14m48-3 12-17 5 1-5 16"/>
      <path d="M44 179h92m25 0h78m28 0h104" opacity=".5"/>
    </g>
    <path d="M53 58h31m-17-9h23m221-20h20" stroke="#A9C8BE" opacity=".45" strokeLinecap="round"/>
  </svg>;
}

export function ListingArt({ item }) {
  const kind = item.id;
  const art = {
    m1: <><rect x="72" y="30" width="176" height="100" rx="7" fill="#233A49"/><rect x="79" y="37" width="162" height="85" rx="3" fill="url(#screen)"/><path d="m79 106 46-41 32 31 28-25 56 41v10H79Z" fill="#82A8A1"/><path d="m145 130-5 15h40l-5-15" fill="#354B55"/></>,
    m2: <><path d="M98 60q0-19 18-19h85q18 0 18 19v58q0 14-14 14h-92q-15 0-15-15Z" fill="#668D82"/><path d="M124 43V32h66v11" fill="none" stroke="#355F58" strokeWidth="8"/><path d="M98 69h121" stroke="#B6C7AD" strokeWidth="5"/><rect x="145" y="67" width="23" height="14" rx="4" fill="#D4D3B5"/></>,
    m3: <><path d="m70 92 111-37 69 30-111 42Z" fill="#C9B49D"/><path d="m70 92 69 35 111-42v11l-111 44-69-36Z" fill="#866D60"/><path d="M74 94V54l66 29v44m-63-70 63 28 103-36v36" fill="none" stroke="#866D60" strokeWidth="7" strokeLinejoin="round"/><path d="m79 70 57 26m-57-13 57 27m6-24 100-35m-100 50 100-36" stroke="#A48A78" strokeWidth="4"/><path d="M78 107v22m61 8v21m105-63v23" stroke="#866D60" strokeWidth="7"/></>,
    m4: <><path d="M112 99V79a48 48 0 0 1 96 0v20" fill="none" stroke="#3D5263" strokeWidth="15"/><path d="M116 77a44 44 0 0 1 88 0" fill="none" stroke="#78909B" strokeWidth="5"/><rect x="98" y="82" width="30" height="47" rx="13" fill="#435B69"/><rect x="192" y="82" width="30" height="47" rx="13" fill="#435B69"/></>,
    m5: <><rect x="76" y="49" width="170" height="85" rx="10" fill="#BBC2BD"/><rect x="84" y="57" width="123" height="65" rx="5" fill="#354F57"/><rect x="91" y="64" width="108" height="49" rx="3" fill="#66838A"/><circle cx="225" cy="78" r="8" fill="#66777B"/><circle cx="225" cy="105" r="8" fill="#66777B"/></>,
    m6: <><path d="m77 91 42-39 36 13 20 24 51 12q18 5 18 18v9H75q-8-17 2-37Z" fill="#43545C"/><path d="M75 119q75 9 169 0v13H77Z" fill="#B7B7A6"/><path d="m128 68 24 8m-33 1 28 9m-35 0 28 9" stroke="#A0ACA7" strokeWidth="4" strokeLinecap="round"/></>,
  };
  const colors = {m1:["#DDE9E4","#C3D9D3"],m2:["#F0E5D4","#E1CEAF"],m3:["#ECE0D7","#DCC8B8"],m4:["#DEE5ED","#C4D1DF"],m5:["#E9E5D8","#D8D0BB"],m6:["#E1E8DF","#C5D6C4"]};
  const palette = colors[kind] || ["#E1EAE6","#C6D9D1"];
  return <svg viewBox="0 0 320 170" className="listing-art" aria-hidden="true">
    <defs><linearGradient id={`bg-${kind}`} x2="1" y2="1"><stop stopColor={palette[0]}/><stop offset="1" stopColor={palette[1]}/></linearGradient><linearGradient id="screen" x2="0" y2="1"><stop stopColor="#689397"/><stop offset="1" stopColor="#AAC0A8"/></linearGradient></defs>
    <rect width="320" height="170" fill={`url(#bg-${kind})`}/><circle cx="268" cy="20" r="68" fill="white" opacity=".13"/>
    <ellipse cx="160" cy="145" rx="99" ry="9" fill="#344D49" opacity=".12"/>
    {art[kind] || <g fill="none" stroke="#64847A" strokeWidth="5" strokeLinejoin="round"><path d="m120 70 40-19 40 19v45l-40 20-40-20Z"/><path d="m120 70 40 20 40-20m-40 20v45"/></g>}
  </svg>;
}
