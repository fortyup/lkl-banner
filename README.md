# LKL Banner Editor

Create custom Twitter / X profile banners inspired by [LKL](https://x.com/LaLKL_) teams, for fans who want to show their team identity.

## Preview

### Editor

![LKL Banner Editor screenshot](docs/screenshot.png)

### Twitter / X profile

![LKL banner displayed on a Twitter / X profile](docs/twitter-profile-preview.png)

## Requirements

- Node.js >= 18
- npm

## Project structure

```text
.
├── docs/                 # README screenshots
├── public/assets/        # Team logos, flags, fonts, and other visual assets
├── src/
│   ├── data/             # Team data and English/French translations
│   ├── utils/            # Canvas banner rendering
│   ├── App.tsx           # Editor interface and state
│   ├── main.tsx          # React entry point
│   ├── styles.css        # Application styles
│   └── types.ts          # Team and banner types
├── index.html            # HTML entry point
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
└── vite.config.ts        # Vite configuration
```

## Installation

```bash
git clone https://github.com/fortyup/lkl-banner
cd lkl-banner
npm ci
```

## Usage

Start the development server:

```bash
npm run dev
```

Build and preview the production version:

```bash
npm run build
npm run preview
```

The editor is available in English and French. Choose a team, enter a username, prefix, role, or X handle, and customize the banner's theme, layout, and visual settings. Accent color customization is available only for the LKL Official preset. Banners can be exported as 3000 × 1000 px PNG files or copied to the clipboard when supported by the browser.

## Contribution

Issues and pull requests are welcome. Please open an issue first to discuss significant changes.

## License

No license has been specified for this project yet. Please do not reuse or redistribute its code without permission. Trademarks and visual assets belong to their respective owners and may be subject to separate terms.
