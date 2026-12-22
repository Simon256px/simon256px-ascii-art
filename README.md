# Simon256px ASCII Art

> **Démo en ligne** : https://simon256px.github.io/simon256px-ascii-art/  
> **Soutenir le projet** : https://ko-fi.com/simon256px

Studio créatif web + CLI combinant :
- Le moteur ASCII de **leo-code-art.vercel.app** (IBM Plex Mono Medium, palette Leo Mint 128 niveaux, dither spatial, bloom bicouche).
- Les couches et effets visuels de **Pryzm** (médias, dégradés animés, masques Bento/Mosaic/Circle, Optics, Glass Distortion, Light, Waves, Pixelate, Halftone, Plaid, Film Grain, ratios, Aléatoire, Undo/Redo).
- Les réglages, palettes rétro, algorithmes de dithering et effets de **Grainrad.com** (Floyd-Steinberg, Atkinson, Stucki, Sierra, GameBoy, CGA, PICO-8, C64, Cyberpunk, Risograph, Sepia, Newspaper, prétraitement Hue/Gamma/Sharpen, Pixel Sort, Edge Detection Sobel/Prewitt/Laplacian, Contour, Crosshatch, Threshold/Duotone, VHS Tape, CRT Scanlines, Courbure CRT, Phosphor, Glitch).
- La direction artistique de **simoncourtois.com** (fond `#0A0A0C`, encre `#E9E9E4`, accent vermillon `#D84122`, police JetBrains Mono, grain subtil).

## Nouveautés principales

### 1. Page « Mes créations » (IndexedDB)
- Cliquez sur **Sauvegarder** (ou `Ctrl+S`) dans le Studio pour enregistrer votre création dans l'archive locale du navigateur (`simon256px_ascii_studio_db`).
- Chaque carte conserve :
  - l'aperçu rendu haute qualité,
  - le média source complet (image, GIF, vidéo ou mode Dégradé),
  - l'intégralité des réglages actifs.
- Ouvrez l'onglet **MES CRÉATIONS** pour parcourir vos cartes, filtrer par type, renommer, supprimer, exporter les réglages en JSON ou cliquer sur `↗` pour reprendre exactement où vous vous êtes arrêté.

### 2. Persistance automatique des réglages
- Tous vos paramètres sont enregistrés automatiquement dans `localStorage` à chaque modification (**AUTO-SAVE**).
- À la réouverture de l'application, vos derniers réglages et votre dernière création/source sont restaurés automatiquement.
- Le bouton **Reset** permet de revenir aux valeurs par défaut à tout moment.

### 3. Lancement rapide
- **Interface web** : double-cliquez sur `start.bat` (lance le serveur local sur `http://localhost:8765`).
- **Ligne de commande Python** :
  ```bash
  python ascii_convert.py samples/test.png --out rendu.png --palette leo-mint
  python ascii_convert.py samples/test.mp4 --out rendu.mp4 --palette original-rgb
  ```

## Soutenir

Si cet outil vous est utile, vous pouvez soutenir le projet sur [Ko-fi](https://ko-fi.com/simon256px).
