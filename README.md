# PUBG Scout

> 🇹🇷 [Türkçe sürüm için tıklayın](README-tr.md)

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0-blue?style=for-the-badge" alt="Version" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=for-the-badge" alt="License" />
  <img src="https://img.shields.io/badge/status-ready-success?style=for-the-badge" alt="Status" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white" alt="html" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white" alt="css" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="js" />
</p>

<p align="center">
  <strong>Blacklist & friends tracker — in the browser, no install</strong>
</p>

<p align="center">
  <a href="https://nightsamuraisec.github.io/pubg-scout/"><img src="https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?style=for-the-badge&logo=github" alt="Live demo" /></a>
</p>

<p align="center">
  <a href="#-about">About</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-folder-structure">Structure</a> ·
  <a href="#-getting-started">Getting Started</a> ·
  <a href="#-usage">Usage</a> ·
  <a href="#-license">License</a>
</p>

---

## 📌 About

**PUBG Scout** is a free browser tool to track players — no install, no account, no server.

### Use it now

👉 **[https://nightsamuraisec.github.io/pubg-scout/](https://nightsamuraisec.github.io/pubg-scout/)** — open the link and start logging.

| Section | What it does |
| --- | --- |
| **Blacklist** | Save suspicious / toxic nicknames with evidence |
| **Friends** | Keep trusted players in a separate list |
| **Settings** | Backup / restore, Discord notifications |

- 🔍 Nick search (`/` shortcut)
- 🔗 Evidence links and local file attachments
- 💾 JSON backup — data stays in your browser only
- 📱 Mobile & desktop friendly
- 🔒 No preloaded list; everyone builds their own

> Fan-made tool — not affiliated with PUBG or Krafton.

By [nightsamuraisec](https://github.com/nightsamuraisec)

---

## 🖼 Screenshots

> Compact preview; **click for full size**.

### Blacklist

<p align="center">
  <a href="screenshots/blacklist.png" title="Enlarge">
    <img src="screenshots/blacklist.png" width="640" alt="Blacklist" />
  </a>
</p>
<p align="center"><sub>🔍 Click to enlarge</sub></p>

### Friends

<p align="center">
  <a href="screenshots/friends.png" title="Enlarge">
    <img src="screenshots/friends.png" width="640" alt="Friends" />
  </a>
</p>
<p align="center"><sub>🔍 Click to enlarge</sub></p>

### Settings

<p align="center">
  <a href="screenshots/settings.png" title="Enlarge">
    <img src="screenshots/settings.png" width="640" alt="Settings" />
  </a>
</p>
<p align="center"><sub>🔍 Click to enlarge</sub></p>

---

## ✨ Features

- 🚫 Blacklist & friends lists
- 🏷 Tags (Cheater, Toxic, Macro, …)
- 📋 Quick, bulk, and detailed entry modes
- 🔗 Evidence URLs + local media
- 💾 JSON backup / restore
- 🔔 Optional Discord webhook
- 🔍 Global nick search

---

## 🗂 Folder Structure

```text
pubg-scout/
├── index.html
├── css/
├── js/
├── screenshots/
│   ├── blacklist.png
│   ├── friends.png
│   └── settings.png
├── tools/
│   └── capture-screenshots.mjs
├── README.md
└── README-tr.md
```

---

## 🚀 Getting Started

### Live site (recommended)

Open in your browser: **[nightsamuraisec.github.io/pubg-scout](https://nightsamuraisec.github.io/pubg-scout/)**

### Run locally

```bash
git clone https://github.com/nightsamuraisec/pubg-scout.git
cd pubg-scout
npx --yes serve .
```

---

## 📖 Usage

1. Add nicknames from **Blacklist** or **Friends**
2. Set tags, clan, notes; attach evidence links or files
3. Export or restore JSON backup from **Settings**

Do not share sensitive evidence publicly — data stays on this device only.

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE).

Issues and contributions are welcome via GitHub.

---

<p align="center"><sub>PUBG Scout · open source · <a href="https://github.com/nightsamuraisec">nightsamuraisec</a></sub></p>
