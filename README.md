# Het Verbond — 3D RTS van Abraham tot Nehemia

Een volledige 3D real-time strategy game (Three.js + TypeScript + Vite) in de visuele taal van *Age of Empires III & IV*, waarin 1.600 jaar uit het Oude Testament speelbaar wordt — van de tenten van Abraham tot de herbouwde muren van Jeruzalem onder Nehemia.

## Belangrijkste kenmerken

- **5 Tijdperken (I–V):** De Aartsvaders, Uittocht & Richteren, Het Verenigd Koninkrijk, Verdeeld Rijk & Assyrië, Ballingschap & Terugkeer — met zichtbare architectuur-evolutie.
- **9 Asymmetrische Beschavingen:** Hebreeën/Juda, Noordrijk Israël, Egypte, Kanaän/Filistea, Midian/Amalek, Aram-Damascus, Neo-Assyrië, Neo-Babylonië en Perzië — elk met unieke eenheid, technologie, wonder, architectuurstijl en eigen AI-persoonlijkheid.
- **9 Campagnes (71 missies) + 3 uitgewerkte voorbeeldmissies:**
  - *Jozef in Egypte: de zeven magere jaren* (voorraadsteden, hofdruk, hongersnood & Gosen)
  - *Hizkia vs. Sanherib: Jeruzalem 701* (Siloam-tunnel, Rabsake-propaganda, Jesaja & de Nacht van Verlossing)
  - *Nehemia: troffel en zwaard* (52 dagen, 8 muursegmenten, puin, nachtraids & Ono-valstrik)
- **Skirmish Lobby (1v1 & 2v2):** 4 tijdperkvensters (Venster A, B, C, Volle Ladder), 8 kaarttypes en 4 moeilijkheidsgraden (**Vredig**, **Verhaal**, **Normaal**, **Moeilijk**).
- **Eén Verbond-spoor (Trouw/Gunst):** Verdien Trouw via altaren, Tabernakel, Tempel, profeten en de **Ark van het Verbond**; geef het uit aan heldenvaardigheden en Raad-decreten — of kies verleidelijke **Afgoderij / Buitenlands Verbond** met risico op oordeel-events.
- **Volledige RTS-besturing & 3D Game Feel:** Fog of War, werkanimaties met bijl/pikhouweel/hamer & vonken, zwevende `+Hout`/`-HP` cijfers, rook/vuur op beschadigde gebouwen, weereffecten, formaties, Control Groups (`Ctrl+1..9`), Attack-Move (`A`), Rally Points, Garrisoning, automatische handelskaravanen, dynamische muziek per tijdperk en Opslaan/Laden.

---

## Lokaal starten

Vereisten: **Node.js 18+** (inclusief `npm`).

```bash
git clone https://github.com/acefoxy/het-verbond-rts.git
cd het-verbond-rts
npm install
npm run dev
```

Open daarna **`http://localhost:5173`** in je browser (Chrome, Firefox, Edge of Safari).

### Productie-build maken

```bash
npm run build
npm run preview
```

---

## Besturing in-game

| Actie | Besturing |
|---|---|
| Selecteren | Linkermuisknop klikken of slepen |
| Alle eenheden van zelfde type selecteren | Dubbelklik op een eenheid |
| Bewegen / Verzamelen / Bouwen / Aanvallen | Rechtermuisknop op doel |
| Inkwartieren (Garrison) | Selecteer troepen → rechtsklik op eigen Toren, Fort of Stadscentrum |
| Rally Point instellen | Selecteer Kazerne/Stadscentrum → rechtsklik op de grond |
| Attack-Move | Druk op `A` + linkermuisknop op doelgebied |
| Legergroepen (Control Groups) | `Ctrl+1..9` opslaan · `1..9` selecteren · dubbeltik = camera focussen |
| Camera bewegen / draaien / zoomen | `WASD` of pijltjes · `Q`/`E` 90° draaien · muiswiel zoomen |
| Alle vrije dorpelingen aan het werk | Klik op **Auto-Werk** links in de HUD |

---

## Uploaden naar GitHub & gratis live delen (GitHub Pages)

1. Maak een nieuwe lege repository aan op [github.com/new](https://github.com/new) (bijv. `het-verbond-rts`).
2. Push dit project vanuit de map `het-verbond-rts`:

```bash
cd het-verbond-rts
git init
git add .
git commit -m "Initial release: Het Verbond 3D RTS"
git branch -M main
git remote add origin https://github.com/acefoxy/het-verbond-rts.git
git push -u origin main
```

3. **Optioneel — direct speelbaar in de browser delen via GitHub Pages:**
   - Ga op GitHub naar **Settings → Pages → Build and deployment → Source** en kies **GitHub Actions**.
   - De meegeleverde workflow (`.github/workflows/deploy.yml`) bouwt en publiceert de game automatisch naar `https://acefoxy.github.io/het-verbond-rts/`.

## Licentie & Assets
- Alle meegeleverde 3D `.glb`-modellen in `public/models/` zijn **CC0 (Public Domain)**.
