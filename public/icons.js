// ============================================================
//  Act Like NPC - Özel el çizimi SVG ikon paketi
//  Kalın koyu kahve kontur (#361f14) + sıcak chibi renk paleti.
// ============================================================
window.GameIcons = (() => {
  const INK = '#2b1e16';

  const SVGS = {
    // 🕵️ Saklanan / Logo: şapkalı gizli casus
    hider: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="12" cy="11" rx="9" ry="2.6" fill="#3a4c63"/>
      <path d="M6.5 10.5 L8 5.2 Q12 3.8 16 5.2 L17.5 10.5 Z" fill="#4b6482"/>
      <path d="M7.5 8.8 H16.5" stroke="#ffd166" stroke-width="2.1"/>
      <circle cx="12" cy="15.2" r="5" fill="#f6d1ad"/>
      <circle cx="10.2" cy="15" r="1.05" fill="${INK}" stroke="none"/>
      <circle cx="13.8" cy="15" r="1.05" fill="${INK}" stroke="none"/>
      <path d="M10.4 17.3 Q12 18.4 13.6 17.3" stroke-width="1.5"/>
    </svg>`,

    // 🔫 Avcı / Nişangâh
    seeker: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="8" fill="#ff6b6b"/>
      <circle cx="12" cy="12" r="4.6" fill="#fff4e0"/>
      <circle cx="12" cy="12" r="1.8" fill="#e04235"/>
      <path d="M12 2.2 V6 M12 18 V21.8 M2.2 12 H6 M18 12 H21.8" stroke-width="2.1"/>
    </svg>`,

    // 🧹 Kalabalığı Azalt: süpürge
    cull: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M15.5 3 L10.2 12.2" stroke="#8f5932" stroke-width="3.2"/>
      <path d="M15.5 3 L10.2 12.2" stroke="${INK}" stroke-width="1.2"/>
      <path d="M7.2 11.4 L12.8 14.4 L11.5 16.6 L5.9 13.6 Z" fill="#e04235"/>
      <path d="M5.9 13.6 L11.5 16.6 L14.5 21.2 Q9.5 22 4.2 19.2 L3.4 16.8 Z" fill="#f5c65b"/>
      <path d="M6.8 16.2 L5.4 19.3 M9.4 17.4 L8.6 20.5 M11.5 18.2 L11.8 20.8" stroke-width="1.3"/>
      <path d="M18.5 7 L19.2 8.8 L21 9.5 L19.2 10.2 L18.5 12 L17.8 10.2 L16 9.5 L17.8 8.8 Z" fill="#ffd166" stroke-width="1.1"/>
    </svg>`,

    // 📡 Radar Bombası: sonar çanağı + dalgalar
    radar: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="10.5" cy="14" r="6.5" fill="#2c3e50"/>
      <circle cx="10.5" cy="14" r="4.2" fill="#2ed573"/>
      <circle cx="10.5" cy="14" r="1.6" fill="#fff"/>
      <path d="M10.5 14 L13.8 10.8" stroke="#fff" stroke-width="1.6"/>
      <path d="M15.2 6.8 A5.2 5.2 0 0 1 19.6 11.2" stroke="#47d9ff" stroke-width="2"/>
      <path d="M16.8 3.6 A8.4 8.4 0 0 1 22 8.8" stroke="#47d9ff" stroke-width="2"/>
    </svg>`,

    // 👕 Kıyafet Değiştirme
    disguise: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 5 L4 8.2 L6.3 11.5 L8.2 10.2 V19.5 H15.8 V10.2 L17.7 11.5 L20 8.2 L16 5 Q12 7.5 8 5 Z" fill="#4982c9"/>
      <path d="M9.6 5.6 Q12 8.6 14.4 5.6" fill="#fff4e0"/>
      <path d="M16.8 14.5 L17.6 16.3 L19.5 17 L17.6 17.7 L16.8 19.5 L16 17.7 L14.2 17 L16 16.3 Z" fill="#ffd166" stroke-width="1.2"/>
    </svg>`,

    // 🌫️ Sis Bombası
    smoke: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6.5 18.5 H17.5 A4 4 0 0 0 18.2 10.6 A5.2 5.2 0 0 0 8.2 9.2 A4.2 4.2 0 0 0 6.5 18.5 Z" fill="#eef3f7"/>
      <path d="M7.5 18.5 H17 A3.2 3.2 0 0 0 18 15.8" stroke="#bcc7d1" stroke-width="2.2"/>
      <path d="M6.5 18.5 H17.5 A4 4 0 0 0 18.2 10.6 A5.2 5.2 0 0 0 8.2 9.2 A4.2 4.2 0 0 0 6.5 18.5 Z"/>
      <path d="M10.5 13.8 Q12.5 12 14.5 13.8" stroke="#6c7b8a" stroke-width="1.5"/>
    </svg>`,

    // 💎 Elmas (haritadaki çok yüzeyli kristalle birebir)
    diamond: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="12,3 20.5,11 12,21 3.5,11" fill="#47d9ff"/>
      <polygon points="12,11 20.5,11 12,21" fill="#1ba4cc"/>
      <polygon points="12,3 16.2,11 7.8,11" fill="#c8f8ff"/>
      <polygon points="12,3 20.5,11 12,21 3.5,11"/>
    </svg>`,

    // 🗿 Heykel (haritadaki yivli sütun + yıldız figürle birebir)
    statue: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <rect x="6" y="18" width="12" height="3.5" rx="1.2" fill="#998f82"/>
      <rect x="8.5" y="10.5" width="7" height="7.5" rx="1" fill="#cdc3b2"/>
      <rect x="7" y="9.2" width="10" height="2.4" rx="1" fill="#dad1c1"/>
      <polygon points="12,2.2 13.6,5.2 17,5.7 14.5,8 15.1,11.2 12,9.6 8.9,11.2 9.5,8 7,5.7 10.4,5.2" fill="#f1c40f"/>
    </svg>`,

    // 🎯 Hedef (VIP görevi)
    target: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="8.5" fill="#e04235"/>
      <circle cx="12" cy="12" r="5.5" fill="#fff9f0"/>
      <circle cx="12" cy="12" r="2.6" fill="#e04235"/>
    </svg>`,

    // 👑 Taç (Lider / Aktif VIP)
    crown: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3.5 18 L5 8 L9.5 12 L12 5.5 L14.5 12 L19 8 L20.5 18 Z" fill="#ffd166"/>
      <rect x="4.5" y="17.5" width="15" height="2.6" rx="1.2" fill="#f0a500"/>
      <circle cx="12" cy="14.5" r="1.3" fill="#e04235" stroke="none"/>
    </svg>`,

    // 🏆 Kupa (Puanlar / Liderlik Tablosu)
    trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7 4.5 H17 V10 A5 5 0 0 1 7 10 Z" fill="#ffd166"/>
      <path d="M7 6.5 H4.5 A2.5 2.5 0 0 0 7 11 M17 6.5 H19.5 A2.5 2.5 0 0 1 17 11"/>
      <path d="M12 15 V18.5 M8.5 18.5 H15.5 L16.5 20.5 H7.5 Z" fill="#e8a427"/>
    </svg>`,

    // ⏱ Kronometre
    timer: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9.5 3 H14.5 M12 3 V5.5"/>
      <circle cx="12" cy="13.5" r="7.5" fill="#fff4e0"/>
      <path d="M12 13.5 V9.2 M12 13.5 L15.2 15" stroke="#e04235" stroke-width="2"/>
    </svg>`,

    // 👻 İzleyici
    ghost: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 19.5 V11 A6 6 0 0 1 18 11 V19.5 L15.5 17.5 L13.2 19.5 L10.8 17.5 L8.5 19.5 Z" fill="#eef4fa"/>
      <circle cx="10" cy="11.2" r="1.2" fill="${INK}" stroke="none"/>
      <circle cx="14" cy="11.2" r="1.2" fill="${INK}" stroke="none"/>
    </svg>`,

    // 💀 Elendi
    dead: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="11.2" r="7.2" fill="#f3ece2"/>
      <rect x="8.8" y="16.8" width="6.4" height="3.2" rx="1.2" fill="#f3ece2"/>
      <path d="M8.5 9.6 L10.8 11.9 M10.8 9.6 L8.5 11.9 M13.2 9.6 L15.5 11.9 M15.5 9.6 L13.2 11.9" stroke-width="1.6"/>
    </svg>`,

    // 🔊 Ses açık
    soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.5 9.5 H8.5 L13.5 5.5 V18.5 L8.5 14.5 H4.5 Z" fill="#ffd166"/>
      <path d="M16.5 9 A4.2 4.2 0 0 1 16.5 15" stroke="#47d9ff" stroke-width="2"/>
      <path d="M19 6.5 A7.5 7.5 0 0 1 19 17.5" stroke="#47d9ff" stroke-width="2"/>
    </svg>`,

    // 🔇 Ses kapalı
    soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.5 9.5 H8.5 L13.5 5.5 V18.5 L8.5 14.5 H4.5 Z" fill="#d9c6b0"/>
      <path d="M16.5 9.5 L21 14 M21 9.5 L16.5 14" stroke="#e04235" stroke-width="2.2"/>
    </svg>`,

    // ⚙️ Ayarlar
    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="7" fill="#c7b9a5"/>
      <circle cx="12" cy="12" r="2.8" fill="#fff4e0"/>
      <path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7.1 7.1 M16.9 16.9 L18.7 18.7 M18.7 5.3 L16.9 7.1 M7.1 16.9 L5.3 18.7" stroke-width="2.2"/>
    </svg>`,

    // ❓ Yardım / Kitap
    help: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="8.8" fill="#ffd166"/>
      <path d="M9.6 9.5 A2.5 2.5 0 1 1 13.8 11.4 C12.8 12.1 12 12.6 12 14" stroke-width="2.1"/>
      <circle cx="12" cy="17.2" r="1.1" fill="${INK}" stroke="none"/>
    </svg>`,

    // ✅ Hazır / Tik
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="8.8" fill="#6bcf7f"/>
      <path d="M8.2 12.2 L10.8 14.8 L16 9.4" stroke="#fff" stroke-width="2.4"/>
    </svg>`,

    // ⏳ Bekliyor
    wait: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7 4 H17 L13.2 11.5 L17 20 H7 L10.8 11.5 Z" fill="#ffe3a3"/>
      <path d="M6 4 H18 M6 20 H18" stroke-width="2.1"/>
    </svg>`,

    // 🎮 Oyun Kur
    play: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9" fill="#ffd166"/>
      <polygon points="10,8 17,12 10,16" fill="#fff"/>
    </svg>`,

    // 🚪 Çıkış / Lobi
    door: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="5" y="3.5" width="11" height="17" rx="2" fill="#c7834c"/>
      <circle cx="13.2" cy="12" r="1.1" fill="#ffd166" stroke="none"/>
      <path d="M16.5 12 H21 M18.8 9.6 L21.2 12 L18.8 14.4" stroke="#fff" stroke-width="2"/>
    </svg>`,

    // 📋 Kopyala
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="8" y="6" width="11" height="14" rx="2" fill="#fff4e0"/>
      <rect x="5" y="4" width="11" height="14" rx="2" fill="#ffe0a6"/>
    </svg>`,

    // 🔗 Bağlantı
    link: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M10 14 L14 10"/>
      <path d="M9.5 17.5 L7.2 19.8 A3.5 3.5 0 0 1 2.2 14.8 L4.5 12.5"/>
      <path d="M14.5 6.5 L16.8 4.2 A3.5 3.5 0 0 1 21.8 9.2 L19.5 11.5"/>
    </svg>`,

    // 🥇 🥈 🥉 Madalyalar
    medal1: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 3 L10.5 10 M16 3 L13.5 10" stroke="#e04235" stroke-width="2.6"/>
      <circle cx="12" cy="14.5" r="6.2" fill="#ffd166"/>
      <text x="12" y="17.8" text-anchor="middle" font-size="9" font-weight="800" fill="${INK}" stroke="none">1</text>
    </svg>`,
    medal2: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 3 L10.5 10 M16 3 L13.5 10" stroke="#4982c9" stroke-width="2.6"/>
      <circle cx="12" cy="14.5" r="6.2" fill="#dce3eb"/>
      <text x="12" y="17.8" text-anchor="middle" font-size="9" font-weight="800" fill="${INK}" stroke="none">2</text>
    </svg>`,
    medal3: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 3 L10.5 10 M16 3 L13.5 10" stroke="#6ba845" stroke-width="2.6"/>
      <circle cx="12" cy="14.5" r="6.2" fill="#e09a5b"/>
      <text x="12" y="17.8" text-anchor="middle" font-size="9" font-weight="800" fill="${INK}" stroke="none">3</text>
    </svg>`,

    // 👥 NPC kalabalık ikonu (turuncu çizgi roman stili)
    crowd: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="7.5" cy="9" r="2.8" fill="#f58a2c"/>
      <path d="M3 19 C3 15.5 5 13.8 7.5 13.8 C10 13.8 12 15.5 12 19 Z" fill="#f58a2c"/>
      <circle cx="16.5" cy="9" r="2.8" fill="#f58a2c"/>
      <path d="M12 19 C12 15.5 14 13.8 16.5 13.8 C19 13.8 21 15.5 21 19 Z" fill="#f58a2c"/>
      <circle cx="12" cy="7.8" r="3.2" fill="#ffb35c"/>
      <path d="M7.2 20 C7.2 15.8 9.2 13.8 12 13.8 C14.8 13.8 16.8 15.8 16.8 20 Z" fill="#ffb35c"/>
    </svg>`,

    // ➖ ➕ Stepper ikonları
    minus: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M6 12 H18"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M6 12 H18 M12 6 V18"/></svg>`,

    // ◀ ▶ Oklar
    arrowLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 L8 12 L15 19"/></svg>`,
    arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5 L16 12 L9 19"/></svg>`,

    // ✖ At (kick) ikonu
    closeX: `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M7 7 L17 17 M17 7 L7 17"/></svg>`,

    // Dekoratif çıkartma (sticker) ikonları
    stickerInfo: `<svg viewBox="0 0 36 36" fill="none">
      <circle cx="18" cy="18" r="15" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="18" cy="18" r="12" fill="#e85d56" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="18" cy="12" r="1.8" fill="#fff"/>
      <path d="M18 16.5 V24" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
    stickerRainbow: `<svg viewBox="0 0 48 36" fill="none">
      <path d="M10 26 A14 14 0 0 1 38 26" stroke="#ff7675" stroke-width="5" stroke-linecap="round"/>
      <path d="M14 26 A10 10 0 0 1 34 26" stroke="#ffd166" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M18 26 A6 6 0 0 1 30 26" stroke="#74b9ff" stroke-width="4" stroke-linecap="round"/>
      <path d="M8 26 A16 16 0 0 1 40 26" stroke="${INK}" stroke-width="2" fill="none"/>
      <path d="M8 29 Q6 24 11 23 Q13 20 17 22 Q20 26 17 29 Z" fill="#ffb8d1" stroke="${INK}" stroke-width="1.8"/>
      <path d="M31 29 Q29 25 33 23 Q36 20 39 23 Q42 25 39 29 Z" fill="#fff" stroke="${INK}" stroke-width="1.8"/>
    </svg>`,
    stickerAlert: `<svg viewBox="0 0 34 34" fill="none">
      <rect x="4" y="4" width="24" height="22" rx="6" fill="#e85d56" stroke="${INK}" stroke-width="2.4"/>
      <path d="M16 9 V17" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      <circle cx="16" cy="21.5" r="1.6" fill="#fff"/>
    </svg>`,
    stickerTicket: `<svg viewBox="0 0 36 28" fill="none">
      <rect x="3" y="4" width="30" height="20" rx="4" fill="#ff9f68" stroke="${INK}" stroke-width="2.2"/>
      <rect x="8" y="8" width="20" height="12" rx="2" fill="#ffe8d6" stroke="${INK}" stroke-width="1.4"/>
      <path d="M12 12 H24 M12 16 H20" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`,
    stickerTools: `<svg viewBox="0 0 36 36" fill="none">
      <path d="M9 27 L25 11" stroke="#f5a642" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M9 27 L25 11" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <path d="M11 9 L27 25" stroke="#8ad8ff" stroke-width="4" stroke-linecap="round"/>
      <path d="M11 9 L27 25" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="26" cy="10" r="4" fill="#ffd166" stroke="${INK}" stroke-width="2"/>
    </svg>`,
  };

  const AVATAR_STYLES = [
    { hair: '#6b3e24', skin: '#f6d1ad', shirt: '#e04235', style: 'short' },
    { hair: '#4a2b18', skin: '#e6b88e', shirt: '#f08235', style: 'messy' },
    { hair: '#7d4d2c', skin: '#f6d1ad', shirt: '#8b5ea6', style: 'bob' },
    { hair: '#2b1d16', skin: '#c68e5f', shirt: '#59963a', style: 'curl' },
    { hair: '#c9883b', skin: '#f5cfb0', shirt: '#4982c9', style: 'part' },
  ];

  function avatarHtml(name, bgHex) {
    let h = 0;
    const s = String(name || 'NPC');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    const st = AVATAR_STYLES[h % AVATAR_STYLES.length];
    const hairSvg = st.style === 'bob'
      ? `<path d="M15 26 Q15 11 28 11 Q41 11 41 26 L42 36 Q38 38 35 33 L35 23 Q28 18 21 23 L21 33 Q18 38 14 36 Z" fill="${st.hair}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`
      : st.style === 'messy'
      ? `<path d="M15 24 Q14 11 28 10 Q42 11 41 24 Q37 18 32 20 Q28 15 23 20 Q18 18 15 24 Z" fill="${st.hair}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`
      : `<path d="M16 24 Q16 11 28 11 Q40 11 40 24 Q34 18 28 19 Q22 18 16 24 Z" fill="${st.hair}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 56 56" fill="none">
      <rect x="2" y="2" width="52" height="52" rx="10" fill="${bgHex || '#f58a2c'}" stroke="${INK}" stroke-width="2.8"/>
      <path d="M11 54 C11 41 18 36 28 36 C38 36 45 41 45 54 Z" fill="${st.shirt}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M23 36 L28 43 L33 36" fill="#fff7ec" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="16.5" cy="26.5" r="3" fill="${st.skin}" stroke="${INK}" stroke-width="2"/>
      <circle cx="39.5" cy="26.5" r="3" fill="${st.skin}" stroke="${INK}" stroke-width="2"/>
      <circle cx="28" cy="25" r="11.5" fill="${st.skin}" stroke="${INK}" stroke-width="2.4"/>
      ${hairSvg}
      <circle cx="23.5" cy="26" r="1.7" fill="${INK}"/>
      <circle cx="32.5" cy="26" r="1.7" fill="${INK}"/>
      <path d="M25 31 Q28 33.5 31 31" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }

  function html(name, cls = '') {
    const svg = SVGS[name];
    if (!svg) return '';
    return `<span class="gi ${cls}" aria-hidden="true">${svg}</span>`;
  }

  function el(name, cls = '') {
    const span = document.createElement('span');
    span.className = cls ? `gi ${cls}` : 'gi';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = SVGS[name] || '';
    return span;
  }

  return { html, el, avatarHtml, has: (name) => !!SVGS[name] };
})();
