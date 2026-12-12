# Nastavitev Firebase Firestore za PGD Trebija organizator

Ta vodič te korak za korakom popelje skozi brezplačno nastavitev **Firebase (Spark paket)** za:
1. **Javne spletne prijave ekip** (`#/prijava/<oznaka-turnirja>`) z izbiro društva (7 društev v občini), samodejnim poimenovanjem ekip (npr. `Trebija 1`, `Trebija 2`), do 4 člani + največ 2 rezervi, ter zasebnimi kontaktnimi podatki vodje ekipe in opombami (vidno samo organizatorju).
2. **Prenos in varnostno kopiranje turnirjev med računalniki**, medtem ko samo vodenje turnirja še naprej teče hitro in brez interneta v `localStorage`.

---

## 1. Ustvari brezplačen Firebase projekt
1. Odpri [Firebase Console](https://console.firebase.google.com/) in se prijavi z Google računom.
2. Klikni **Add project** (Dodaj projekt) in ga poimenuj npr. `pgd-trebija-organizator`.
3. **Google Analytics** lahko izklopiš (ni potreben) in klikni **Create project**.
4. Projekt ostane na brezplačnem **Spark** paketu (1 GB shrambe, 50.000 branj in 20.000 pisanj na dan, brez kreditne kartice in brez uspavanja baze).

## 2. Vklopi Firestore Database
1. V levem meniju odpri **Build → Firestore Database** in klikni **Create database**.
2. Za lokacijo (Location) izberi evropsko regijo, npr. **`eur3 (europe-west)`** ali **`europe-west3 (Frankfurt)`**.
3. Začni v **Production mode** in klikni **Create**.

## 3. Nastavi varnostna pravila (`firestore.rules`)
1. V **Firestore Database** odpri zavihek **Rules**.
2. Kopiraj celotno vsebino datoteke `firestore.rules` iz tega repozitorija in jo prilepi v urejevalnik.
3. V funkciji `isOrganizer()` odkomentiraj in vpiši e-poštne naslove organizatorjev (z malimi črkami!), npr.:
   ```js
   request.auth.token.email.lower() in [
     'matic.primer@gmail.com',
     'organizator@pgd-trebija.si'
   ]
   ```
   *(Alternativa brez urejanja pravil: v Firestore ročno ustvari zbirko `organizers` in dodaj prazen dokument z ID-jem enakega e-poštnega naslova z malimi črkami.)*
4. Klikni **Publish** (Objavi).

> **Zakaj je to varno?**  
> Javne prijave zapišejo samo ime ekipe in društvo v javno podzbirko `publicTeams`, medtem ko se člani, rezerve, telefonska številka, e-pošta vodje in opombe zapišejo v zasebno podzbirko `registrations`, ki jo lahko bere **izključno prijavljen organizator**. Tudi prenos turnirjev (`cloudTournaments`) je dostopen samo organizatorju.

## 4. Vklopi Authentication (Google + E-pošta/geslo)
1. V levem meniju odpri **Build → Authentication** in klikni **Get started**.
2. V zavihku **Sign-in method** vklopi:
   * **Google** (izberi e-pošto za podporo in klikni **Save**),
   * **Email/Password** (vklopi samo prvo stikalo *Email/Password* in klikni **Save**).
3. Če želiš uporabljati prijavo z e-pošto in geslom, v zavihku **Users** klikni **Add user** in ustvari račun za organizatorja (z istim e-naslovom kot v `firestore.rules`).
4. V zavihku **Settings → Authorized domains** klikni **Add domain** in dodaj svojo GitHub Pages domeno:
   * **`cyborneweb.github.io`**  
   *(Za lokalni razvoj je `localhost` že dodan samodejno.)*

## 5. Registriraj spletno aplikacijo in pridobi 6 ključev
1. Klikni ikono zobnika (**Project settings**) poleg *Project Overview*.
2. Spodaj v razdelku **Your apps** klikni ikono **`</>` (Web)**, vpiši vzdevek npr. `PGD Trebija Web` (Firebase Hosting ni potreben) in klikni **Register app**.
3. Iz prikazanega objekta `firebaseConfig` skopiraj naslednjih 6 vrednosti:
   * `apiKey` → `VITE_FIREBASE_API_KEY`
   * `authDomain` → `VITE_FIREBASE_AUTH_DOMAIN`
   * `projectId` → `VITE_FIREBASE_PROJECT_ID`
   * `storageBucket` → `VITE_FIREBASE_STORAGE_BUCKET`
   * `messagingSenderId` → `VITE_FIREBASE_MESSAGING_SENDER_ID`
   * `appId` → `VITE_FIREBASE_APP_ID`

## 6. Poveži aplikacijo (lokalno in na GitHub Pages)
### Za lokalni razvoj
Kopiraj `.env.example` v `.env.local` (datoteka `.env.local` je v `.gitignore` in se nikoli ne naloži na GitHub) ter prilepi svojih 6 vrednosti. Nato ponovno zaženi `npm run dev`.

### Za živo spletno stran na GitHub Pages
1. V svojem GitHub repozitoriju odpri **Settings → Secrets and variables → Actions**.
2. V zavihku **Secrets** klikni **New repository secret** za vsakega od 6 ključev (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`).
3. V zavihku **Actions** ponovno zaženi delovni tok **Deploy to GitHub Pages** (ali naredi nov `git push`).

---

## Kako uporabljaš oblak in prijave na dan dogodka
1. V zgornji vrstici aplikacije klikni **☁️ Oblak** in se prijavi z Google računom ali e-pošto/geslom.
2. V zavihku **Spletne prijave ekip** ustvari in shrani prijavnico — dobiš **povezavo (`#/prijava/...`) in QR kodo**, ki jo pošlješ društvom v občini.
3. Ko prijave prispejo, klikni **Osveži prijave** ter z enim klikom **Uvozi vse nove ekipe** neposredno v Cornhole turnir.
4. V zavihku **Prenos turnirjev (oblak)** lahko turnir kadarkoli shraniš v Firebase na enem računalniku in ga naložiš na drugem računalniku pred začetkom dogodka.
