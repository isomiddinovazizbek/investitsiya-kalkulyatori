# Investitsiya kalkulyatori

O‘zbek tilidagi investitsiya kalkulyatori: daromad, inflyatsiya va komissiyani hisobga olgan holda hisoblash, maqsad uchun kerakli oylik summani topish, ssenariylarni taqqoslash va rejalarni brauzerda saqlash.

## Texnologiyalar

React 18, TypeScript, Vite 6, Recharts. Hisoblash mantig‘i UI’dan ajratilgan: `src/calculations.ts`.

## Mahalliy ishga tushirish

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

## GitHub Pages

`main` bo‘limiga har qanday push qilganda `.github/workflows/deploy.yml` loyihani yig‘ib, GitHub Pages’ga joylashtiradi. Repo sozlamalarida **Settings → Pages → Build and deployment → Source: GitHub Actions** tanlangan bo‘lishi kerak.

`vite.config.ts` dagi `base: './'` tufayli sayt ham ildiz, ham `/repo-nomi/` manzilida ishlaydi.

## Xususiyatlar

- Foiz davri: oylik yoki yillik samarali; muddat oy/yil rejimida.
- Inflyatsiya va komissiya “Qo‘shimcha sozlamalar”da.
- Balans va kiritilgan pul chiziqlari bilan grafik, oy bo‘yicha tooltip.
- Ikki ssenariyni nomlash va solishtirish.
- Maqsad kalkulyatori va natijani hisoblashga o‘tkazish.
- Saqlangan rejalar `localStorage` da; qayta ochish, nomini o‘zgartirish, tasdiq bilan o‘chirish.

## Litsenziya

MIT — batafsil [LICENSE](LICENSE) faylida.
