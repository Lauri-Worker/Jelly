// Designs (Farbschemata + Schriften) und Fächer, gemeinsam genutzt von Server und Oberfläche.

export const THEMES = {
  klassisch: {
    name: 'Klassisch Blau', bg: 'FFFFFF', surface: 'EEF3FB', primary: '1F4E9A', accent: 'F2A900',
    text: '1C2430', muted: '5B6677', onPrimary: 'FFFFFF', headFont: 'Calibri', bodyFont: 'Calibri', style: 'band',
  },
  dunkel: {
    name: 'Modern Dunkel', bg: '15171C', surface: '22262E', primary: '6C8CFF', accent: '3DDC97',
    text: 'F2F4F8', muted: 'A3AAB8', onPrimary: '0E1014', headFont: 'Segoe UI', bodyFont: 'Segoe UI', style: 'bar',
  },
  pastell: {
    name: 'Pastell Freundlich', bg: 'FFF9F3', surface: 'FDEBDD', primary: 'E07A5F', accent: '81B29A',
    text: '3D405B', muted: '7A7C93', onPrimary: 'FFFFFF', headFont: 'Trebuchet MS', bodyFont: 'Trebuchet MS', style: 'round',
  },
  natur: {
    name: 'Natur Grün', bg: 'F6F8F1', surface: 'E3EBD5', primary: '3E6B35', accent: 'C98B2B',
    text: '233021', muted: '5F6E58', onPrimary: 'FFFFFF', headFont: 'Georgia', bodyFont: 'Calibri', style: 'band',
  },
  minimal: {
    name: 'Minimal Weiß', bg: 'FFFFFF', surface: 'F4F4F4', primary: '111111', accent: 'E63946',
    text: '111111', muted: '6B6B6B', onPrimary: 'FFFFFF', headFont: 'Arial', bodyFont: 'Arial', style: 'plain',
  },
  tafel: {
    name: 'Kreidetafel', bg: '2F4F3A', surface: '3B5E47', primary: 'F5F1E6', accent: 'F7D774',
    text: 'F5F1E6', muted: 'C9D3C6', onPrimary: '2F4F3A', headFont: 'Comic Sans MS', bodyFont: 'Comic Sans MS', style: 'plain',
  },
  sonne: {
    name: 'Warmer Sonnenuntergang', bg: 'FFF6EC', surface: 'FFE3C7', primary: 'B23A48', accent: 'F28C28',
    text: '3A1F1D', muted: '7D5A50', onPrimary: 'FFFFFF', headFont: 'Georgia', bodyFont: 'Georgia', style: 'bar',
  },
  neon: {
    name: 'Tech Neon', bg: '0B1020', surface: '141B33', primary: '00E5FF', accent: 'FF3DCB',
    text: 'E8ECFF', muted: '8D97C2', onPrimary: '0B1020', headFont: 'Consolas', bodyFont: 'Segoe UI', style: 'bar',
  },
};

// Weitere Designs mit eigenen Verzierungen (style: glow, frame, geo, notebook, split, magazine).
Object.assign(THEMES, {
  bordeaux: {
    name: 'Bordeaux Lounge', bg: '1A1212', surface: '2A1D1D', primary: '8C1C35', accent: 'E9C98F',
    text: 'F3E8D8', muted: 'B9A693', onPrimary: 'F6EEE2', headFont: 'Century Gothic', bodyFont: 'Century Gothic', style: 'glow',
  },
  creme: {
    name: 'Creme & Bordeaux', bg: 'F5EDE2', surface: 'EADCC9', primary: '7A1830', accent: 'B8865B',
    text: '2B1B17', muted: '7A6458', onPrimary: 'FFFFFF', headFont: 'Georgia', bodyFont: 'Century Gothic', style: 'frame',
  },
  mitternacht: {
    name: 'Mitternacht & Gold', bg: '0E1525', surface: '18223A', primary: 'C9A45C', accent: 'E8D5A8',
    text: 'EEF0F5', muted: '9AA3B8', onPrimary: '0E1525', headFont: 'Georgia', bodyFont: 'Segoe UI', style: 'frame',
  },
  nachtwald: {
    name: 'Nachtwald', bg: '0F1A14', surface: '18271F', primary: '2F6B4F', accent: 'D9B77E',
    text: 'EAF1EA', muted: '9DB3A4', onPrimary: 'F2F7F2', headFont: 'Century Gothic', bodyFont: 'Century Gothic', style: 'glow',
  },
  ozean: {
    name: 'Ozean', bg: 'F2F8FA', surface: 'DCEEF3', primary: '0E4D64', accent: '22A39F',
    text: '12313D', muted: '587784', onPrimary: 'FFFFFF', headFont: 'Trebuchet MS', bodyFont: 'Trebuchet MS', style: 'geo',
  },
  lavendel: {
    name: 'Lavendel Traum', bg: 'FAF7FF', surface: 'EDE6FB', primary: '6D4AB2', accent: 'F08FAE',
    text: '2E2544', muted: '7B7293', onPrimary: 'FFFFFF', headFont: 'Trebuchet MS', bodyFont: 'Trebuchet MS', style: 'geo',
  },
  retro: {
    name: 'Retro 70er', bg: 'FFF4E0', surface: 'F8DFB4', primary: 'B8410E', accent: 'E3A23B',
    text: '3B2314', muted: '82614A', onPrimary: 'FFF4E0', headFont: 'Georgia', bodyFont: 'Verdana', style: 'split',
  },
  salbei: {
    name: 'Sand & Salbei', bg: 'F5F1E8', surface: 'E6E0D0', primary: '5F7454', accent: 'C48A5A',
    text: '2F3428', muted: '6F7466', onPrimary: 'FFFFFF', headFont: 'Georgia', bodyFont: 'Calibri', style: 'split',
  },
  notizbuch: {
    name: 'Notizbuch', bg: 'FFFDF6', surface: 'FFF4CF', primary: '1F3A93', accent: 'D7263D',
    text: '1E2A4A', muted: '66708A', onPrimary: 'FFFFFF', headFont: 'Trebuchet MS', bodyFont: 'Trebuchet MS', style: 'notebook',
  },
  magazin: {
    name: 'Magazin', bg: 'FFFFFF', surface: 'F2F0EC', primary: '111111', accent: 'D62828',
    text: '141414', muted: '6B6B6B', onPrimary: 'FFFFFF', headFont: 'Georgia', bodyFont: 'Arial', style: 'magazine',
  },
});

export const SUBJECTS = {
  allgemein: { name: 'Allgemein / Fächerübergreifend', icon: '📚', hint: 'Klar strukturiert, verständlich, mit Beispielen.' },
  mathe: { name: 'Mathematik', icon: '📐', hint: 'Definitionen, Sätze, Rechenwege Schritt für Schritt, Beispielaufgaben mit Lösung. Formeln als Klartext (z. B. a² + b² = c²).' },
  deutsch: { name: 'Deutsch', icon: '✍️', hint: 'Textauszüge/Zitate, Fachbegriffe der Literatur- und Sprachanalyse, Schreibaufträge.' },
  englisch: { name: 'Englisch', icon: '🇬🇧', hint: 'Vokabeln, Grammatikregeln mit Beispielsätzen, Kommunikationsaufgaben.' },
  franzoesisch: { name: 'Französisch', icon: '🇫🇷', hint: 'Vokabeln, Grammatik mit Beispielsätzen, landeskundliche Bezüge.' },
  spanisch: { name: 'Spanisch', icon: '🇪🇸', hint: 'Vokabeln, Grammatik mit Beispielsätzen, landeskundliche Bezüge.' },
  latein: { name: 'Latein', icon: '🏛️', hint: 'Formen, Übersetzungsbeispiele, Bezüge zur Antike.' },
  biologie: { name: 'Biologie', icon: '🧬', hint: 'Fachbegriffe, Prozesse als Abläufe (Schritt-Folien), Struktur-Funktions-Bezüge.' },
  chemie: { name: 'Chemie', icon: '⚗️', hint: 'Reaktionsgleichungen als Text, Versuchsaufbau/Beobachtung/Deutung, Sicherheitshinweise.' },
  physik: { name: 'Physik', icon: '🔭', hint: 'Größen mit Einheiten, Formeln, Experimente, Alltagsbezüge.' },
  informatik: { name: 'Informatik', icon: '💻', hint: 'Algorithmen als Schritte, Codebeispiele kurz halten, Begriffe klar definieren.' },
  geschichte: { name: 'Geschichte', icon: '🏺', hint: 'Zeitleisten, Ursachen/Folgen, Quellenarbeit, Perspektiven.' },
  geografie: { name: 'Geografie / Erdkunde', icon: '🌍', hint: 'Räumliche Einordnung, Ursache-Wirkung, Daten und Fallbeispiele.' },
  politik: { name: 'Politik / Sozialkunde', icon: '🗳️', hint: 'Pro/Contra, Institutionen, aktuelle Bezüge, Urteilsbildung.' },
  wirtschaft: { name: 'Wirtschaft', icon: '📈', hint: 'Modelle, Fallbeispiele, Kennzahlen, Pro/Contra.' },
  religion: { name: 'Religion / Ethik', icon: '🕊️', hint: 'Positionen vergleichen, Fragen zum Nachdenken, Zitate.' },
  kunst: { name: 'Kunst', icon: '🎨', hint: 'Werkbetrachtung, Epochenmerkmale, Gestaltungsaufträge.' },
  musik: { name: 'Musik', icon: '🎵', hint: 'Epochen, Komponisten, Hörbeispiele beschreiben, Fachbegriffe.' },
  sport: { name: 'Sport', icon: '⚽', hint: 'Bewegungsabläufe in Schritten, Regeln, Sicherheit.' },
  sachunterricht: { name: 'Sachunterricht', icon: '🔎', hint: 'Sehr einfache Sprache, Alltagsbeispiele, kurze Sätze.' },
};

export const LAYOUTS = ['bullets', 'two_column', 'definition', 'quote', 'steps', 'quiz', 'task', 'image', 'section', 'summary', 'agenda', 'objectives', 'sources'];
