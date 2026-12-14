# halfbrain

Chat 1-1 anonima. Ognuno è mezzo cervello: due persone si collegano scrivendo la stessa password, senza account e senza nomi. Una volta collegati si resta dentro, anche chiudendo e riaprendo l'app.

- I messaggi spariscono 3 ore dopo essere stati letti. Il timer parte quando l'altra metà apre la chat, non quando invii.
- Interruttore ON/OFF per dire se sei disponibile.
- Indicatore online/offline dell'altra metà.
- Invio di file e immagini fino a 25 MB, che spariscono insieme al messaggio.
- GIF da GIPHY (serve una chiave gratuita, vedi sotto).
- Il logo in alto si chiude in un cerchio intero quando entrambe le metà sono su ON.

L'interfaccia è su GitHub Pages: `index.html` contiene solo la configurazione, il resto sta in `app.js` e `app.css`. Messaggi, file e presenza passano da Supabase (piano gratuito).

## Messa in funzione

### 1. Supabase

1. Crea un progetto su [supabase.com](https://supabase.com).
2. **Authentication → Sign In / Providers**: attiva **Anonymous sign-ins**.
3. **SQL Editor**: incolla il contenuto di `schema.sql` e premi **Run**. Lo script crea tabelle, regole di sicurezza, bucket per i file e il job di pulizia ogni 5 minuti.
   Se ricevi un errore su `pg_cron`, attiva l'estensione da **Database → Extensions** e rilancia lo script.
4. **Project Settings → API**: copia il **Project URL** e la chiave **anon / publishable**.

### 2. App

1. Apri `index.html` e sostituisci i due valori in cima allo script:
   ```js
   const SUPABASE_URL = 'https://XXXX.supabase.co';
   const SUPABASE_ANON_KEY = 'INCOLLA-QUI-LA-CHIAVE-ANON';
   ```
   La chiave anon è fatta per stare nel codice pubblico: l'accesso ai dati è limitato dalle policy del database.
2. Carica `index.html` in un repository GitHub.
3. **Settings → Pages**: scegli il branch `main` e la cartella root. Dopo un minuto l'app è su `https://tuonome.github.io/nome-repo/`.

### 3. Uso

- Decidete insieme una password (almeno 6 caratteri; maiuscole e spazi in più non contano).
- Uno dei due la scrive e tocca **Entra**: il cervello è creato e aspetta l'altra metà.
- L'altro scrive la stessa password: le due metà si uniscono e restano unite.
- Su iPhone: Safari → Condividi → **Aggiungi alla schermata Home**, e poi entrate dall'app installata (ha una memoria separata da Safari).
- La password serve solo per collegarsi: non viene mai inviata in chiaro, il server riceve solo la sua impronta.

### 4. GIF (facoltativo)

Create una chiave API gratuita su [developers.giphy.com](https://developers.giphy.com) e incollatela in `index.html` alla riga `const GIPHY_KEY = '';`. Senza chiave il pulsante GIF resta nascosto.

### Aggiornamenti del database

Su un progetto già avviato con `schema.sql`, lanciate anche `migration_002.sql` (password al posto del codice, GIF).

## Cose da sapere

- **Anonimato.** L'identità è un ID anonimo salvato sul dispositivo. Se cancelli i dati del browser perdi l'accesso al cervello e serve crearne uno nuovo.
- **Non è cifrata end-to-end.** I messaggi restano nel database Supabase finché non scadono, e chi amministra il progetto può leggerli dalla dashboard. La cifratura lato client è il passo successivo naturale.
- **Screenshot.** Nessuna app web può impedirli.
- **Puntualità della cancellazione.** Il messaggio sparisce dallo schermo allo scadere delle 3 ore, e dal database entro 5 minuti. Il file allegato viene rimosso dallo Storage la prima volta che una delle due metà apre l'app dopo la scadenza.
- **Piano gratuito.** Supabase mette in pausa i progetti gratuiti inattivi per un certo periodo; se succede, va riattivato dalla dashboard.
- **Dividere il cervello** (menu sul logo) cancella conversazione e file per entrambi; per ricollegarvi serve una password nuova o la stessa riscritta da tutti e due.
- **Password indovinabile.** Chi indovina la password di un cervello che aspetta ancora l'altra metà può entrarci al suo posto: sceglietene una lunga.
- **GIF.** Le GIF arrivano dai server di GIPHY, che vede le richieste fatte dal telefono.
