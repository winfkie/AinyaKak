import { clamp, countMatches, paragraphsOf, round, truncate, words } from "./text";
import type {
  EssayAnalysis,
  EssayRequest,
  EssayRewrite,
  InterviewReport,
  InterviewSetup,
  InterviewTurn,
  ParagraphNote,
  ScoreDimension,
} from "./types";

/* ------------------------------------------------------------------ */
/* Kosakata bantu                                                      */
/* ------------------------------------------------------------------ */

const STOPWORDS = new Set([
  "yang", "dengan", "untuk", "dalam", "adalah", "akan", "pada", "juga", "saya", "kami",
  "kita", "mereka", "dari", "karena", "sebagai", "tidak", "sudah", "telah", "bisa",
  "dapat", "lebih", "agar", "supaya", "tetapi", "namun", "tetap", "masih", "harus",
  "ingin", "mau", "saat", "ketika", "setelah", "sebelum", "tahun", "orang", "banyak",
  "sangat", "secara", "terhadap", "tentang", "antara", "melalui", "bahwa", "oleh",
  "atau", "karena", "merupakan", "menjadi", "membuat", "melakukan", "mendapat",
  "punya", "mempunyai", "salah", "satu", "dua", "hal", "hal-hal", "sesuatu", "semua",
  "setiap", "bagi", "kepada", "seperti", "jika", "apabila", "maka", "sehingga",
]);

const FILLERS = [
  "sangat", "banget", "banyak", "berbagai", "hal-hal", "pokoknya", "sebenarnya",
  "dll", "dsb", "dan lain-lain", "membantu", "cukup", "agak", "sangat ingin",
];

const TRANSITIONS = [
  "namun", "oleh karena itu", "sebagai contoh", "selain itu", "dengan demikian",
  "pertama", "kedua", "ketiga", "akhirnya", "sementara itu", "lebih jauh",
  "konkretnya", "sebaliknya", "akibatnya",
];

const CONTRIBUTION = [
  "kontribusi", "kembali", "dampak", "berdampak", "komunitas", "masyarakat",
  "mengabdi", "perubahan", "manfaat", "pemberdayaan",
];

const STUDY = ["studi", "program", "kurikulum", "riset", "penelitian", "kampus", "universitas", "mata kuliah"];

/* ------------------------------------------------------------------ */
/* Metrik                                                              */
/* ------------------------------------------------------------------ */

interface Metrics {
  wordCount: number;
  paragraphs: string[];
  avgSentence: number;
  sentences: number;
  transitions: number;
  fillers: number;
  specificity: number;
  contribution: number;
  study: number;
  mentionsScholarship: boolean;
  firstPerson: number;
}

function measure(text: string, scholarship: string): Metrics {
  const paragraphs = paragraphsOf(text);
  const wordList = words(text);
  const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter((s) => s.length > 2);
  const avgSentence = sentences.length > 0 ? wordList.length / sentences.length : wordList.length;
  const lower = text.toLowerCase();

  const transitions = TRANSITIONS.reduce(
    (acc, word) => acc + countMatches(lower, new RegExp(`\\b${word}\\b`, "g")),
    0,
  );
  const fillers = FILLERS.reduce(
    (acc, word) => acc + countMatches(lower, new RegExp(`\\b${word}\\b`, "g")),
    0,
  );
  const contribution = CONTRIBUTION.reduce(
    (acc, word) => acc + countMatches(lower, new RegExp(`\\b${word}\\b`, "g")),
    0,
  );
  const study = STUDY.reduce(
    (acc, word) => acc + countMatches(lower, new RegExp(`\\b${word}\\b`, "g")),
    0,
  );

  const numbers = countMatches(text, /\b\d+([.,]\d+)?%?\b/g);
  const properNouns = countMatches(text, /\b[A-Z][a-z]{2,}\b/g);

  return {
    wordCount: wordList.length,
    paragraphs,
    avgSentence,
    sentences: sentences.length,
    transitions,
    fillers,
    specificity: numbers + Math.min(6, Math.round(properNouns / 3)),
    contribution,
    study,
    mentionsScholarship: lower.includes(scholarship.toLowerCase()) || lower.includes("beasiswa"),
    firstPerson: countMatches(lower, /\bsaya\b/g),
  };
}

function topKeywords(text: string, limit = 5): string[] {
  const freq = new Map<string, number>();
  for (const raw of text.toLowerCase().match(/[a-zà-ÿ]{5,}/g) || []) {
    if (STOPWORDS.has(raw)) continue;
    freq.set(raw, (freq.get(raw) ?? 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

function bandFor(score: number): { band: string; headline: string } {
  if (score >= 85) return { band: "Sangat kompetitif", headline: "Esai ini sudah mendekati standar penerima beasiswa." };
  if (score >= 75) return { band: "Kompetitif", headline: "Fondasi kuat — perlu penajaman bukti dan penutup." };
  if (score >= 65) return { band: "Cukup, perlu perbaikan", headline: "Arah sudah benar, tetapi argumen masih terlalu umum." };
  if (score >= 55) return { band: "Berisiko gugur", headline: "Panelis akan sulit menemukan alasan memilih kamu." };
  return { band: "Perlu ditulis ulang", headline: "Struktur dan bukti belum cukup untuk lolos seleksi berkas." };
}

/* ------------------------------------------------------------------ */
/* Catatan per paragraf                                                */
/* ------------------------------------------------------------------ */

function paragraphNote(
  paragraph: string,
  index: number,
  total: number,
  metrics: Metrics,
): ParagraphNote {
  const lower = paragraph.toLowerCase();
  const paraWords = words(paragraph).length;
  const hasNumber = /\d/.test(paragraph);
  const fillerCount = FILLERS.reduce(
    (acc, word) => acc + countMatches(lower, new RegExp(`\\b${word}\\b`, "g")),
    0,
  );

  const candidates: Omit<ParagraphNote, "paragraph" | "excerpt">[] = [];

  if (
    index === 0 &&
    /^(nama saya|saya adalah|perkenalkan|assalamualaikum|saya ingin (melanjutkan|mengikuti|menjadi)|saya tertarik)/i.test(
      paragraph.trim(),
    )
  ) {
    candidates.push({
      severity: "tinggi",
      weakness: "Pembuka memakai pola template (perkenalan diri), bukan pemicu masalah yang membuat panelis ingin membaca lanjut.",
      suggestion: "Ganti dua kalimat pertama dengan satu momen konkret: tempat, waktu, dan masalah yang kamu lihat langsung.",
    });
  }

  if (index === 0 && paraWords < 40) {
    candidates.push({
      severity: "sedang",
      weakness: "Paragraf pembuka terlalu pendek sehingga konteks masalah belum terbangun.",
      suggestion: "Tambahkan satu kalimat dampak (siapa yang dirugikan) sebelum menyebut solusi.",
    });
  }

  if (!hasNumber && paraWords > 25) {
    const variants = [
      {
        weakness: "Klaim di paragraf ini tidak ditopang angka, nama program, atau bukti yang bisa diverifikasi.",
        suggestion: "Sisipkan satu bukti terukur: jumlah peserta, persentase perubahan, durasi, atau nama institusi.",
      },
      {
        weakness: "Paragraf bergerak di level gagasan; belum ada kejadian nyata yang bisa ditelusuri panelis.",
        suggestion: "Tambah satu adegan singkat: tempat, waktu, siapa yang terlibat, dan hasil akhirnya.",
      },
      {
        weakness: "Tidak ada capaian yang bisa diukur, sehingga pembaca sulit menilai besarnya dampak.",
        suggestion: "Bandingkan kondisi sebelum dan sesudah: angka awal, angka akhir, dan rentang waktunya.",
      },
    ];
    candidates.push({ severity: "sedang", ...variants[index % variants.length] });
  }

  if (!/\bsaya\b/i.test(lower)) {
    candidates.push({
      severity: "sedang",
      weakness: "Paragraf ditulis tanpa sudut pandang personal, jadi peranmu tidak terlihat.",
      suggestion: 'Ubah kalimat pasif menjadi tindakanmu sendiri: "saya memutuskan…", "saya mengubah…".',
    });
  }

  if (fillerCount >= 2) {
    candidates.push({
      severity: "sedang",
      weakness: `Ada ${fillerCount} kata pengisi (mis. "sangat", "berbagai", "banyak") yang melemahkan ketegasan.`,
      suggestion: "Hapus kata pengisi dan ganti dengan angka atau kata kerja spesifik.",
    });
  }

  const sentenceCount = paragraph.split(/[.!?]+/).filter((s) => s.trim().length > 2).length;
  if (sentenceCount > 0 && paraWords / sentenceCount > 30) {
    candidates.push({
      severity: "rendah",
      weakness: "Kalimat rata-rata melebihi 30 kata — sulit diikuti saat dibaca cepat.",
      suggestion: "Pecah menjadi dua kalimat: satu untuk klaim, satu untuk bukti.",
    });
  }

  if (index === total - 1) {
    const hasFuture = /(akan|rencana|kembali|kontribusi|setelah studi|ke depan)/i.test(lower);
    if (!hasFuture) {
      candidates.push({
        severity: "tinggi",
        weakness: "Penutup berhenti pada ringkasan, tanpa rencana setelah studi — bagian yang paling dicari panelis beasiswa.",
        suggestion: "Tutup dengan target 2-5 tahun: peran, institusi, dan dampak yang bisa diukur.",
      });
    }
  }

  if (candidates.length === 0) {
    const variants = [
      {
        weakness: "Paragraf ini masih normatif: pernyataan benar secara umum, tetapi belum khas milikmu.",
        suggestion: "Tambahkan detail yang hanya bisa ditulis olehmu — nama program, peran spesifik, atau kegagalan yang kamu perbaiki.",
      },
      {
        weakness: "Isi paragraf bisa dipakai kandidat mana pun; belum ada jejak pengalamanmu.",
        suggestion: "Sebut satu keputusan sulit yang kamu ambil di lapangan dan alasannya.",
      },
      {
        weakness: "Paragraf menjelaskan niat, bukan bukti bahwa niat itu sudah diuji.",
        suggestion: "Tutup paragraf dengan hasil konkret dari tindakan yang sudah kamu lakukan.",
      },
    ];
    candidates.push({ severity: "rendah", ...variants[index % variants.length] });
  }

  const rank = { tinggi: 0, sedang: 1, rendah: 2 } as const;
  const chosen = candidates.sort((a, b) => rank[a.severity] - rank[b.severity])[0];

  return {
    paragraph: index + 1,
    excerpt: truncate(paragraph, 110),
    ...chosen,
  };
}

/* ------------------------------------------------------------------ */
/* Rewrite                                                             */
/* ------------------------------------------------------------------ */

function buildRewrite(req: EssayRequest, metrics: Metrics, keywords: string[]): EssayRewrite {
  const k1 = keywords[0] ?? "isu utama";
  const k2 = keywords[1] ?? "dampak";
  const k3 = keywords[2] ?? "kolaborasi";
  const field = keywords.slice(0, 2).join(" dan ") || "bidang yang kamu pilih";

  return {
    title: `Draf perbaikan — ${req.essayType} ${req.scholarship}`,
    paragraphs: [
      `Esai ini berangkat dari satu kejadian yang saya alami langsung: [siapa] di [tempat] menghadapi [masalah], dan saya ikut menanganinya selama [durasi]. Dari situ saya berhenti melihat ${k1} sebagai isu abstrak. Masalahnya punya ukuran: [angka awal] sebelum intervensi, [angka akhir] sesudahnya. Bagi ${req.scholarship}, alasan saya mendaftar berakar pada jarak antara kedua angka itu.`,
      `Bukti pertama datang dari peran saya sebagai [peran] di [organisasi/proyek]. Saya memegang tanggung jawab [tugas spesifik] dan menghasilkan [angka 1], [angka 2], serta [angka 3]. Yang saya pelajari bukan hanya cara menjalankan program, tetapi cara mengukur apakah ${k2} benar-benar terjadi atau hanya terlihat terjadi.`,
      `Kedua, saya memilih program ${field} di [universitas tujuan] karena dua mata kuliah, [mata kuliah 1] dan [mata kuliah 2], menutup celah kompetensi saya: [celah spesifik]. Rencana studi saya terbagi dua. Tahun pertama saya memperkuat metode [metode]; tahun kedua saya menguji [hipotesis/rencana tesis] pada konteks [lokasi studi].`,
      `Setelah studi, saya kembali ke [institusi/daerah] untuk mengambil peran [peran konkret]. Target yang saya pasang: [angka target] dalam [jangka waktu], diukur lewat [indikator]. Bagi ${req.scholarship}, rencana ini relevan karena [alasan spesifik yang menghubungkan visi beasiswa dengan kebutuhan lapangan]. Saya juga menyiapkan rencana cadangan bila [risiko utama] terjadi.`,
      `Saya tidak mengklaim sudah selesai. Yang saya bawa adalah rekam jejak kecil yang konsisten, rencana yang bisa diuji, dan alasan yang jelas untuk kembali. ${k3} bukan kata penutup bagi saya, melainkan pekerjaan yang sudah saya mulai.`,
    ],
    closingNote:
      "Draf ini disusun dari pola tulisanmu. Isi semua bagian [dalam kurung siku] dengan data nyata sebelum dipakai — jangan pernah mengirim esai yang masih berisi placeholder.",
  };
}

/* ------------------------------------------------------------------ */
/* Analisis esai (fallback)                                            */
/* ------------------------------------------------------------------ */

export function fallbackEssayAnalysis(req: EssayRequest, reason?: string): EssayAnalysis {
  const text = req.text.trim();
  const m = measure(text, req.scholarship);
  const keywords = topKeywords(text);

  const structure = clamp(
    44 + m.paragraphs.length * 8 + Math.min(18, m.transitions * 4) - (m.avgSentence > 28 ? 8 : 0) - (m.paragraphs.length < 3 ? 8 : 0),
    28,
    96,
  );
  const depth = clamp(
    40 + Math.min(28, m.specificity * 4) + (m.wordCount >= 260 ? 8 : 0) - Math.min(12, m.fillers * 1.5),
    26,
    95,
  );
  const relevance = clamp(
    38 + (m.mentionsScholarship ? 14 : 0) + Math.min(18, m.contribution * 3) + Math.min(12, m.study * 3),
    28,
    96,
  );
  const clarity = clamp(
    84 - Math.max(0, m.avgSentence - 20) * 1.5 - m.fillers * 2 - (m.wordCount < 160 ? 12 : 0),
    34,
    95,
  );
  const impact = clamp(36 + Math.min(30, m.contribution * 6) + Math.min(16, m.specificity * 2) + (m.firstPerson > 6 ? 6 : 0), 26, 96);

  const breakdown: ScoreDimension[] = [
    {
      label: "Struktur & Alur",
      score: round(structure),
      note: `${m.paragraphs.length} paragraf, ${m.sentences} kalimat, ${m.transitions} penanda transisi.`,
    },
    {
      label: "Kedalaman Argumen",
      score: round(depth),
      note: m.specificity >= 4 ? "Ada bukti terukur yang bisa diverifikasi." : "Bukti masih kualitatif; panelis sulit memverifikasi klaim.",
    },
    {
      label: "Relevansi Beasiswa",
      score: round(relevance),
      note: m.mentionsScholarship ? `${req.scholarship} disebut eksplisit di dalam esai.` : `Nama ${req.scholarship} belum muncul — koneksi ke seleksi terasa lemah.`,
    },
    {
      label: "Gaya & Kejelasan",
      score: round(clarity),
      note: `Rata-rata ${round(m.avgSentence)} kata per kalimat, ${m.fillers} kata pengisi.`,
    },
    {
      label: "Dampak & Kontribusi",
      score: round(impact),
      note: m.contribution >= 3 ? "Rencana kontribusi terbaca, tinggal dipertajam angkanya." : "Kontribusi masih berupa niat, belum rencana.",
    },
  ];

  const score = round(
    structure * 0.22 + depth * 0.26 + relevance * 0.2 + clarity * 0.16 + impact * 0.16,
  );
  const { band, headline } = bandFor(score);

  const summary: [string, string] = [
    m.specificity >= 3
      ? `Kekuatan utama ada pada bukti konkret: ${m.specificity} elemen terukur (angka/nama lembaga) membuat klaimmu lebih dipercaya.`
      : `Suaramu personal dan mudah diikuti, tetapi hampir semua klaim masih berupa pernyataan tanpa bukti terukur.`,
    m.paragraphs.length < 3
      ? `Risiko terbesar: esai hanya ${m.paragraphs.length} blok paragraf, sehingga panelis sulit memetakan alur motivasi → bukti → rencana.`
      : m.mentionsScholarship
        ? `Risiko terbesar: bagian rencana setelah studi masih normatif dan belum menyebut target yang bisa diukur.`
        : `Risiko terbesar: nama ${req.scholarship} dan alasan memilihnya belum muncul, padahal itu kriteria penilaian pertama.`,
  ];

  const notes = m.paragraphs.slice(0, 6).map((p, i) => paragraphNote(p, i, Math.min(6, m.paragraphs.length), m));

  return {
    score,
    band,
    headline,
    summary,
    breakdown,
    paragraphNotes: notes,
    strengths: [
      m.firstPerson >= 4 ? "Sudut pandang orang pertama konsisten, esai terasa milikmu." : "Topik utama esai jelas sejak paragraf pertama.",
      m.wordCount >= 250 ? `Panjang esai (${m.wordCount} kata) cukup untuk mengembangkan argumen.` : `Esai ringkas (${m.wordCount} kata) sehingga cepat dibaca panelis.`,
      m.transitions >= 3 ? "Alur antarparagraf punya penanda transisi yang membantu pembaca." : "Kalimat relatif pendek sehingga mudah dipindai.",
    ],
    risks: [
      m.specificity < 3 ? "Tidak ada angka atau nama program yang bisa diverifikasi panelis." : "Angka yang ada belum dibandingkan dengan kondisi awal, jadi dampaknya sulit dinilai.",
      m.mentionsScholarship ? "Koneksi ke nilai spesifik beasiswa masih umum." : `Nama ${req.scholarship} tidak disebut, sehingga esai terasa bisa dipakai untuk beasiswa mana pun.`,
      "Rencana kontribusi belum menyebut peran, institusi, dan tenggat.",
    ],
    rewrite: buildRewrite(req, m, keywords),
    meta: {
      engine: "fallback",
      model: "scholarprep-standard",
      latencyMs: 0,
      generatedAt: new Date().toISOString(),
      note: "Analisis dibuat dengan mesin penilaian standar.",
    },
  };
}

/* ------------------------------------------------------------------ */
/* Wawancara (fallback)                                                */
/* ------------------------------------------------------------------ */

const FOCUS_AREAS = [
  "Motivasi & latar belakang",
  "Pemahaman bidang",
  "Relevansi beasiswa & tujuan studi",
  "Rencana studi",
  "Kontribusi & dampak",
  "Ketahanan & kerja tim",
  "Penutup & kesadaran diri",
];

export function fallbackFocus(index: number): string {
  return FOCUS_AREAS[Math.min(index, FOCUS_AREAS.length - 1)];
}

export function fallbackQuestion(index: number, setup: InterviewSetup): string {
  const major = setup.major.trim() || "bidang yang kamu pilih";
  const bank = [
    `Sebelum kita masuk ke rencana studi, jelaskan dalam 60 detik: masalah konkret apa di ${major} yang membuatmu yakin harus menempuh studi ini sekarang, bukan dua tahun lagi?`,
    `Sebutkan satu keputusan di ${major} yang menurutmu salah, dan jelaskan dasarnya. Saya ingin tahu cara kamu menilai, bukan hafalan teori.`,
    `Mengapa ${setup.scholarship}? Jika beasiswa ini tidak ada, apa rencana B-mu — dan mengapa rencana itu lebih lemah?`,
    `Tahun pertama studimu akan padat. Sebutkan dua mata kuliah atau laboratorium yang paling kamu butuhkan, dan apa yang akan kamu bawa pulang dari keduanya.`,
    `Setelah lulus, kamu kembali. Sebutkan peran, institusi, dan satu angka yang ingin kamu ubah dalam dua tahun pertama.`,
    `Ceritakan satu kegagalan yang kamu sebabkan sendiri. Apa yang kamu ubah pada cara kerjamu setelah itu?`,
    `Kalau saya hanya punya satu kursi dan kandidat lain punya IPK lebih tinggi serta organisasi lebih banyak, apa satu hal yang membuat saya harus memilihmu?`,
  ];
  return bank[Math.min(index, bank.length - 1)];
}

export function fallbackPanelistReply(
  answer: string,
  nextIndex: number,
  setup: InterviewSetup,
): string {
  const trimmed = answer.trim();
  const answerWords = words(trimmed).length;
  const quote = truncate(trimmed.replace(/[.!?]+$/, ""), 70);

  let reaction: string;
  if (answerWords < 12) {
    reaction = `Jawabanmu terlalu singkat — "${quote}" belum cukup untuk saya nilai.`;
  } else if (!/\d/.test(trimmed)) {
    reaction = `Kamu menyebut "${quote}", tetapi belum ada angka atau contoh yang bisa saya verifikasi.`;
  } else {
    reaction = `Baik, poin "${quote}" saya catat.`;
  }

  return `${reaction}\n\n${fallbackQuestion(nextIndex, setup)}`;
}

export function fallbackInterviewReport(
  turns: InterviewTurn[],
  setup: InterviewSetup,
  reason?: string,
): InterviewReport {
  const answers = turns.filter((t) => t.role === "candidate").map((t) => t.content);
  const allText = answers.join(" ");
  const totalWords = words(allText).length;
  const avgWords = answers.length > 0 ? Math.round(totalWords / answers.length) : 0;
  const numbers = countMatches(allText, /\b\d+([.,]\d+)?%?\b/g);
  const contributionHits = CONTRIBUTION.reduce(
    (acc, word) => acc + countMatches(allText.toLowerCase(), new RegExp(`\\b${word}\\b`, "g")),
    0,
  );
  const fillerHits = FILLERS.reduce(
    (acc, word) => acc + countMatches(allText.toLowerCase(), new RegExp(`\\b${word}\\b`, "g")),
    0,
  );

  const lowerAll = allText.toLowerCase();
  const mentionsFailure = /(gagal|kegagalan|salah|keliru|tidak berhasil)/.test(lowerAll);
  const mentionsChange = /(ubah|mengubah|perbaiki|memperbaiki|sejak itu|sekarang saya)/.test(lowerAll);
  const mentionsInstitution = /(bappeda|kementerian|lembaga|institusi|universitas|pemda|dinas|yayasan|ngo)/.test(lowerAll);
  const mentionsTimeline = /(tahun|bulan|target|tenggat)/.test(lowerAll);
  const mentionsScholarship = setup.scholarship
    ? lowerAll.includes(setup.scholarship.toLowerCase())
    : false;

  const motivation = clamp(52 + Math.min(24, avgWords) + (numbers > 0 ? 6 : 0), 40, 94);
  const relevance = clamp(
    48 + (contributionHits > 2 ? 14 : 4) + Math.min(16, numbers * 3) + (mentionsScholarship ? 5 : 0),
    38,
    94,
  );
  const evidence = clamp(42 + Math.min(28, numbers * 7) + (avgWords > 45 ? 8 : 0), 32, 94);
  const plan = clamp(
    46 + Math.min(24, contributionHits * 6) + (numbers >= 2 ? 8 : 0) + (mentionsInstitution ? 6 : 0) + (mentionsTimeline ? 4 : 0),
    34,
    94,
  );
  const comms = clamp(80 - fillerHits * 2 - (avgWords < 20 ? 14 : 0) + (avgWords > 40 ? 6 : 0), 36, 94);

  const overallScore = round(
    motivation * 0.22 + relevance * 0.2 + evidence * 0.24 + plan * 0.2 + comms * 0.14,
  );

  const verdict =
    overallScore >= 80
      ? "Kandidat kuat: jawaban terstruktur dan berbasis bukti."
      : overallScore >= 68
        ? "Cukup menjanjikan, tetapi bukti kuantitatif masih tipis."
        : "Berisiko: jawaban masih normatif dan sulit diverifikasi.";

  return {
    overallScore,
    verdict,
    criteria: [
      { label: "Kejelasan Motivasi", score: round(motivation), note: motivation >= 75 ? "Motivasi punya pemicu personal yang jelas." : "Motivasi masih abstrak; belum ada pemicu personal." },
      { label: "Relevansi Tujuan", score: round(relevance), note: mentionsScholarship ? `Tujuan studi terhubung eksplisit ke ${setup.scholarship}.` : `Kaitan dengan ${setup.scholarship} belum eksplisit.` },
      { label: "Kedalaman Bukti", score: round(evidence), note: numbers > 0 ? `${numbers} data kuantitatif disebut — pertahankan.` : "Tidak ada angka, durasi, atau nama program yang disebut." },
      { label: "Rencana Kontribusi", score: round(plan), note: plan >= 70 ? "Rencana pascastudi punya arah yang bisa diuji." : "Belum ada peran, institusi, dan tenggat pascastudi." },
      { label: "Komunikasi & Ketahanan", score: round(comms), note: comms >= 78 ? "Panjang jawaban wajar dan alurnya mudah diikuti." : "Jawaban terlalu pendek untuk menunjukkan kedalaman." },
    ],
    strengths: [
      avgWords >= 35 ? `Rata-rata jawabanmu ${avgWords} kata — cukup untuk membangun argumen.` : "Kamu cepat merespons pertanyaan panelis.",
      contributionHits > 2 ? "Kata kunci kontribusi muncul konsisten sepanjang sesi." : "Kamu tetap fokus pada bidang studi yang dipilih.",
      numbers > 0 ? "Kamu menyebut data, sehingga klaim lebih mudah dipercaya." : "Nada bicara tenang dan tidak defensif.",
    ],
    gaps: [
      numbers === 0
        ? "Tidak ada satu pun angka atau capaian terukur dalam jawabanmu."
        : "Angka yang disebut belum dibandingkan dengan kondisi awal.",
      mentionsFailure && mentionsChange
        ? "Cerita kegagalan sudah menunjukkan perubahan perilaku; tinggal ditutup dengan dampak terukurnya."
        : "Jawaban tentang kegagalan belum menunjukkan perubahan perilaku yang spesifik.",
      mentionsInstitution && mentionsTimeline
        ? "Rencana pascastudi sudah menyebut institusi dan tenggat; perkuat dengan indikator keberhasilan."
        : `Rencana kontribusi belum menyebut institusi tujuan dan tenggat di ${setup.major || "bidangmu"}.`,
    ],
    nextSteps: [
      "Siapkan tiga cerita STAR (Situation, Task, Action, Result) dengan satu angka di bagian Result.",
      "Latih jawaban 60-90 detik; rekam dan hitung kata pengisi.",
      `Tulis satu paragraf rencana 2 tahun pascastudi untuk ${setup.scholarship} dengan target terukur.`,
    ],
    sampleAnswer: `Saya melihat masalahnya langsung saat [konteks spesifik]. Sebagai [peran], saya menangani [tugas] dan hasilnya [angka]. Dari situ saya sadar kompetensi saya di [celah] masih kurang, dan itu yang ingin saya tutup lewat ${setup.major || "program studi ini"}. Setelah lulus saya kembali ke [institusi] untuk [peran], dengan target [angka] dalam dua tahun. Bagi ${setup.scholarship}, rencana ini masuk akal karena [alasan spesifik].`,
    meta: {
      engine: "fallback",
      model: "scholarprep-standard",
      latencyMs: 0,
      generatedAt: new Date().toISOString(),
      note: "Laporan dibuat dengan mesin penilaian standar.",
    },
  };
}
