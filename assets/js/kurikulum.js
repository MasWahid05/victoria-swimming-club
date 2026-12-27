// KURIKULUM PER GAYA — tiap baris: 'Nama tahap | kriteria bintang 5 | nama lama (dipisah ;) agar nilai siswa terbawa'
// Nama tahap harus unik di semua gaya. Ubah isinya dari aplikasi: menu Kurikulum → Edit.
export const VERSI_MATERI = 2;

export const MATERI = [
  { name: 'Gaya Bebas', badge: 'Lencana Gaya Bebas', isi: {
    'Keselamatan & Adaptasi Air': [
      'Memahami instruksi keselamatan dasar | Menyebutkan dan mematuhi aturan: tidak berlari, tidak mendorong, masuk kolam dengan izin pelatih | Memahami aturan keselamatan kolam',
      'Masuk & keluar kolam dengan aman | Turun dan naik lewat tangga atau tepi kolam sendiri tanpa dibantu',
      'Berjalan di air setinggi dada | Berjalan maju, mundur, dan menyamping 5 meter tanpa berpegangan',
      'Bubbling (meniup gelembung air) | Meniup gelembung lewat hidung dan mulut 10 kali berturut-turut | Meniup gelembung di dalam air',
      'Memasukkan wajah ke air 5 detik | Seluruh wajah masuk air 5 detik, tenang, tanpa menyeka mata berulang kali | Membasahi wajah tanpa takut',
      'Bobbing — napas berirama 10 kali | Hirup di atas, buang di bawah air, 10 kali tanpa jeda',
      'Melompat ke kolam dangkal | Melompat dari tepi dengan kaki dulu, mendarat lutut ditekuk, langsung berdiri | Melompat masuk ke air dengan bantuan'
    ],
    'Mengapung & Meluncur': [
      'Mengapung telungkup (star float) 5 detik | Badan rata, lengan dan kaki terbuka, wajah di air, tanpa bantuan 5 detik',
      'Berdiri kembali dari posisi mengapung | Menarik lutut ke dada, menekan tangan ke bawah, lalu berdiri seimbang',
      'Meluncur depan (front glide) | Meluncur telungkup 3 meter setelah menolak dinding | Meluncur telungkup 3 meter',
      'Meluncur dengan kedua tangan depan | Posisi streamline: lengan lurus menjepit telinga, meluncur 5 meter | Meluncur dengan tolakan dinding'
    ],
    'Posisi Tubuh': [
      'Posisi tubuh gaya bebas | Badan rata di permukaan, pinggul dan tumit tidak tenggelam',
      'Posisi kepala & pandangan gaya bebas | Pandangan ke dasar kolam, permukaan air di sekitar garis rambut',
      'Rotasi badan gaya bebas | Bahu dan pinggul berputar bersama ke kiri dan kanan, kepala tetap diam'
    ],
    'Gerakan Kaki': [
      'Kicking berpegangan di tepi kolam | Tendangan dari pangkal paha, lutut lentur, telapak kaki lurus, 30 detik | Berpegangan di tepi sambil menendang',
      'Flutter kick dengan papan | 10 meter memakai papan, kaki bergantian tanpa berhenti | Tendangan kaki dengan papan 5 meter;Kicking dengan alat bantu',
      'Kicking dengan papan tanpa bantuan pelatih | 15 meter sendiri, arah lurus',
      'Flutter kick tanpa papan | 10 meter posisi streamline tanpa alat | Tendangan gaya bebas tanpa papan 10 m',
      'Flutter kick dengan ritme stabil | 15 meter dengan irama tetap dan percikan kecil',
      'Latihan kaki + napas | Menendang sambil mengambil napas teratur 15 meter, kaki tidak berhenti saat bernapas'
    ],
    'Gerakan Lengan': [
      'Gerakan tangan gaya bebas di darat | Meniru kayuhan bergantian 10 kali dengan urutan benar',
      'Entry — tangan masuk air gaya bebas | Ujung jari masuk lebih dulu, segaris bahu, tidak menyilang garis tengah',
      'Catch — menangkap air gaya bebas | Siku tinggi, telapak dan lengan bawah menghadap ke belakang',
      'Pull — tarikan gaya bebas | Menarik air di bawah badan sampai pinggul',
      'Push & recovery gaya bebas | Mendorong sampai paha, siku keluar lebih dulu, lengan rileks di atas air',
      'Kayuhan satu lengan gaya bebas | 10 meter tiap sisi, lengan lain lurus di depan',
      'Gerakan lengan gaya bebas 10 m | Pull technique lengkap (catch–pull–push–recovery) bergantian 10 meter'
    ],
    'Pernapasan': [
      'Buang napas di dalam air gaya bebas | Mengembuskan napas terus-menerus selama wajah di air',
      'Napas samping berpegangan di tepi | Kepala berputar ke samping, satu telinga tetap di air, 10 kali',
      'Ambil napas ke samping | 10 meter dengan papan, kepala berputar dan tidak terangkat',
      'Bilateral breathing (napas kiri & kanan) | Bernapas setiap 3 kayuhan sejauh 15 meter'
    ],
    'Koordinasi & Jarak': [
      'Koordinasi kaki & lengan gaya bebas 10 m | Kaki terus menendang saat lengan mengayuh, 10 meter',
      'Gaya bebas lengkap dengan napas 15 m | Kaki, lengan, dan napas menyatu 15 meter tanpa berhenti | Renang 15 m tanpa berhenti',
      'Gaya bebas terkoordinasi 25 m | 25 meter tanpa berhenti dengan teknik yang tetap terjaga',
      'Tolakan dinding & streamline gaya bebas | Menolak dengan dua kaki, meluncur, lalu mulai mengayuh saat laju berkurang',
      'Mengapung tegak (treading) 30 detik | Kepala di atas air 30 detik di tempat dalam, didampingi pelatih | Treading water 30 detik;Mengapung tegak (treading) 15 detik'
    ]
  } },
  { name: 'Gaya Punggung', badge: 'Lencana Gaya Punggung', isi: {
    'Mengapung & Meluncur Telentang': [
      'Mengapung telentang dengan bantuan | Rileks, telinga masuk air, ditopang pelatih 10 detik',
      'Mengapung telentang sendiri 10 detik | Pinggul naik, dada terbuka, tanpa bantuan 10 detik',
      'Berdiri kembali dari posisi telentang | Dagu ke dada, lutut ditarik, menekan tangan, lalu berdiri seimbang',
      'Meluncur telentang 3 meter | Menolak dinding dan meluncur telentang 3 meter dengan badan lurus',
      'Streamline telentang 5 meter | Lengan lurus menjepit telinga, meluncur 5 meter'
    ],
    'Posisi Tubuh Punggung': [
      'Posisi tubuh gaya punggung | Pinggul dekat permukaan, badan tidak menekuk seperti duduk',
      'Posisi kepala gaya punggung | Kepala diam, pandangan ke atas, telinga di garis air',
      'Rotasi bahu gaya punggung | Bahu bergantian keluar dari air, kepala tetap diam'
    ],
    'Gerakan Kaki Punggung': [
      'Kicking telentang memeluk papan | 10 meter, lutut tidak keluar dari air',
      'Tendangan kaki gaya punggung 10 m | 10 meter tanpa papan, lengan di samping badan',
      'Kicking punggung streamline 15 m | 15 meter dengan lengan lurus di atas kepala',
      'Kicking punggung dengan rotasi badan | 6 tendangan miring kiri, 6 miring kanan, sejauh 10 meter'
    ],
    'Gerakan Lengan Punggung': [
      'Gerakan lengan punggung di darat | Memutar lengan bergantian 10 kali, siku lurus saat naik',
      'Entry punggung — kelingking masuk dulu | Lengan lurus segaris bahu, kelingking masuk air lebih dulu',
      'Catch & pull gaya punggung | Siku menekuk di samping badan dan mendorong air ke arah kaki',
      'Push & recovery gaya punggung | Tangan selesai di paha, keluar dengan ibu jari, lengan lurus',
      'Kayuhan satu lengan gaya punggung | 10 meter tiap sisi, lengan lain di samping badan',
      'Gerakan lengan gaya punggung 10 m | Kedua lengan selalu berlawanan, 10 meter tanpa berhenti'
    ],
    'Pernapasan & Irama Punggung': [
      'Napas teratur gaya punggung | Hirup saat satu lengan naik, buang saat lengan lain naik',
      'Irama 6 tendangan per putaran lengan | Kaki dan lengan berirama tetap sejauh 15 meter'
    ],
    'Koordinasi & Jarak Punggung': [
      'Gaya punggung dasar 10 m | Kaki dan lengan menyatu 10 meter',
      'Gaya punggung lurus di lintasan 15 m | 15 meter tanpa menabrak tali atau berbelok',
      'Gaya punggung 25 m | 25 meter tanpa berhenti dengan teknik terjaga',
      'Start gaya punggung dari dinding | Berpegangan di tepi, menolak ke belakang, lalu meluncur telentang',
      'Finis gaya punggung dengan aman | Menghitung kayuhan dan menyentuh dinding tanpa terbentur'
    ]
  } },
  { name: 'Gaya Dada', badge: 'Lencana Gaya Dada', isi: {
    'Posisi Tubuh & Meluncur Dada': [
      'Meluncur & posisi badan gaya dada | Badan lurus, lengan di depan, meluncur 5 meter',
      'Posisi kepala gaya dada | Pandangan ke bawah saat meluncur, leher tidak mendongak',
      'Menjaga pinggul tetap tinggi gaya dada | Pinggul dekat permukaan saat kaki ditarik'
    ],
    'Gerakan Kaki Dada': [
      'Tendangan dada duduk di tepi kolam | Urutan tekuk – buka – dorong – rapat, 10 kali benar',
      'Memutar telapak kaki ke luar (flex) | Ujung kaki menghadap ke luar sebelum mendorong',
      'Tendangan dada berpegangan di tepi | Tumit ditarik ke pinggul, lutut tidak terlalu lebar, 10 kali',
      'Tendangan dada dengan papan 10 m | 10 meter, kedua kaki bergerak bersamaan dan seimbang',
      'Tendangan gaya dada | 10 meter tanpa papan, kaki rapat setelah mendorong',
      'Meluncur setelah tendangan dada | Menahan posisi lurus 2 detik setelah setiap tendangan'
    ],
    'Gerakan Lengan Dada': [
      'Gerakan lengan dada di darat | Urutan buka – tarik – satukan – luncurkan, 10 kali benar',
      'Outsweep & catch gaya dada | Tangan membuka selebar bahu lebih sedikit, siku tetap tinggi',
      'Insweep gaya dada | Tangan menyapu ke dalam di depan dada, tidak melewati bahu',
      'Recovery lengan gaya dada | Kedua tangan didorong lurus ke depan dengan cepat',
      'Gerakan lengan gaya dada | 10 meter memakai pelampung kaki (pull buoy)'
    ],
    'Pernapasan Dada': [
      'Ambil napas gaya dada | Kepala naik saat tangan menyapu ke dalam, masuk lagi saat tangan ke depan',
      'Buang napas saat meluncur gaya dada | Mengembuskan napas di air selama fase meluncur',
      'Satu napas setiap kayuhan gaya dada | 10 meter dengan satu napas di tiap kayuhan'
    ],
    'Koordinasi & Jarak Dada': [
      'Irama tarik – napas – tendang – luncur | Urutan benar di setiap kayuhan sejauh 10 meter',
      '2 tendangan 1 tarikan gaya dada | 10 meter untuk melatih waktu dan luncuran',
      'Gaya dada terkoordinasi 15 m | 15 meter lengkap tanpa berhenti',
      'Gaya dada 25 m | 25 meter, kedua tangan dan kaki selalu bersamaan',
      'Pull-out bawah air gaya dada | Satu tarikan panjang dan satu tendangan di bawah air setelah tolakan',
      'Sentuhan dua tangan & pembalikan dada | Menyentuh dinding dengan dua tangan bersamaan, lalu berbalik dan menolak'
    ]
  } },
  { name: 'Gaya Kupu-kupu', badge: 'Lencana Gaya Kupu-kupu', isi: {
    'Gelombang Tubuh': [
      'Gerakan badan bergelombang | Gelombang mulai dari dada ke pinggul, 10 meter dengan lengan di samping',
      'Gelombang tubuh dengan lengan di depan | 10 meter posisi streamline, bahu tetap lentur',
      'Dolphin kick bawah air 5 m | 5 meter di bawah air setelah menolak dinding'
    ],
    'Gerakan Kaki Kupu-kupu': [
      'Tendangan lumba-lumba berpegangan di tepi | Kedua kaki rapat, tenaga dari pinggul, 15 kali',
      'Tendangan lumba-lumba dengan papan 10 m | 10 meter, kedua kaki selalu bersamaan',
      'Tendangan lumba-lumba | 10 meter tanpa papan',
      'Tendangan lumba-lumba telentang 10 m | 10 meter telentang, lutut tidak keluar dari air'
    ],
    'Gerakan Lengan Kupu-kupu': [
      'Gerakan lengan kupu-kupu di darat | Kedua lengan berputar bersamaan 10 kali dengan urutan benar',
      'Entry kupu-kupu selebar bahu | Kedua tangan masuk bersamaan selebar bahu, ibu jari lebih dulu',
      'Catch & pull kupu-kupu | Siku tinggi, menarik air ke bawah badan sampai pinggul',
      'Recovery lengan kupu-kupu | Kedua lengan dilempar rendah di atas air dan rileks',
      'Kayuhan satu lengan kupu-kupu 10 m | 10 meter tiap sisi sambil menjaga gelombang tubuh',
      'Gerakan lengan gaya kupu-kupu | Kedua lengan 3–4 kayuhan berturut-turut'
    ],
    'Pernapasan Kupu-kupu': [
      'Ambil napas gaya kupu-kupu | Dagu naik rendah ke depan di akhir tarikan',
      'Kepala masuk sebelum tangan kupu-kupu | Wajah kembali ke air lebih dulu daripada tangan',
      'Napas setiap 2 kayuhan kupu-kupu | 10 meter dengan satu napas setiap dua kayuhan'
    ],
    'Koordinasi & Jarak Kupu-kupu': [
      '2 tendangan setiap 1 kayuhan kupu-kupu | Tendangan pertama saat tangan masuk, kedua saat tangan keluar',
      'Kombinasi 2 kanan 2 kiri 2 penuh | Drill satu lengan dan dua lengan sejauh 15 meter',
      'Gaya kupu-kupu dasar 10 m | 10 meter lengkap',
      'Gaya kupu-kupu 15 m | 15 meter lengkap dengan irama tetap',
      'Gaya kupu-kupu 25 m | 25 meter tanpa berhenti dengan teknik terjaga',
      'Sentuhan dua tangan & pembalikan kupu-kupu | Menyentuh dinding dengan dua tangan bersamaan, lalu berbalik dan menolak'
    ]
  } },
  { name: 'Gaya Ganti & Lomba', badge: 'Lencana Gaya Ganti', isi: {
    'Start & Pembalikan': [
      'Start dari tepi kolam | Menolak kuat, masuk air dengan tangan lebih dulu, badan lurus, di kolam dalam',
      'Start dari balok start | Posisi siap, reaksi cepat, masuk air di satu titik, didampingi pelatih',
      'Flip turn gaya bebas | Salto depan, menolak dinding, lalu meluncur lurus',
      'Pembalikan gaya punggung | Berbalik sesuai aturan dan menolak telentang',
      'Pembalikan sesuai aturan tiap gaya | Memperagakan sentuhan dan pembalikan keempat gaya | Pembalikan sederhana (open turn)'
    ],
    'Gaya Ganti': [
      'Urutan gaya ganti perorangan | Menyebutkan dan melakukan: kupu-kupu, punggung, dada, bebas',
      'Peralihan antar gaya | Berganti gaya di dinding dengan sentuhan yang sah',
      'Renang 100 m gaya campuran ringan | 100 meter gabungan gaya dengan istirahat singkat',
      '100 m gaya ganti perorangan | 100 meter lengkap sesuai urutan dan aturan'
    ],
    'Daya Tahan & Tempo': [
      'Renang 100 m gaya bebas tanpa berhenti | 100 meter dengan teknik terjaga',
      'Renang 200 m tanpa berhenti | 200 meter gaya apa pun tanpa berhenti',
      'Menjaga tempo dengan pace clock | 4 × 25 meter dengan selisih waktu tidak lebih dari 2 detik'
    ],
    'Persiapan Lomba': [
      'Mencapai target waktu 50 m gaya bebas | Mencapai target waktu yang ditetapkan pelatih',
      'Estafet & pergantian perenang | Start estafet saat teman menyentuh dinding, tidak mendahului',
      'Strategi lomba & pemanasan | Menjalankan pemanasan sendiri dan membagi tenaga saat lomba',
      'Mengikuti lomba resmi / simulasi | Menyelesaikan satu lomba atau simulasi tanpa diskualifikasi'
    ]
  } }
];

const lower = s => String(s).trim().toLowerCase();
// Bentuk level aplikasi. `ada` = { nama tahap lama: id } supaya nilai siswa tetap menempel.
export function susunGaya(uid, ada = {}) {
  const old = Object.fromEntries(Object.entries(ada).map(([k, v]) => [lower(k), v])); const pakai = new Set();
  return MATERI.map((g, i) => ({
    order: i + 1, name: g.name, badge: g.badge, gaya: true, versi: VERSI_MATERI,
    competencies: Object.entries(g.isi).flatMap(([grup, rows]) => rows.map(r => {
      const [name, ket = '', dari = ''] = r.split(' | ');
      const id = [name, ...dari.split(';')].map(n => old[lower(n)]).find(x => x && !pakai.has(x)) || uid();
      pakai.add(id); return { id, name, grup, ket };
    }))
  }));
}
// kelompokkan tahap menurut bagian (Gerakan Kaki, Pernapasan, …)
export function perBagian(comps) {
  const m = new Map(); (comps || []).forEach(k => { const g = k.grup || ''; if (!m.has(g)) m.set(g, []); m.get(g).push(k); }); return [...m];
}
