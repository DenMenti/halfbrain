# halfbrain

Chat 1-1 anonima. Ognuno è mezzo cervello: due persone si collegano con un codice di 6 caratteri, senza account e senza nomi.

- I messaggi spariscono 3 ore dopo essere stati letti. Il timer parte quando l'altra metà apre la chat, non quando invii.
- Interruttore ON/OFF per dire se sei disponibile.
- Indicatore online/offline dell'altra metà.
- Invio di file e immagini fino a 25 MB, che spariscono insieme al messaggio.
- Il logo in alto si chiude in un cerchio intero quando entrambe le metà sono su ON.

L'interfaccia è un solo file (`index.html`) ospitato su GitHub Pages. Messaggi, file e presenza passano da Supabase (piano gratuito).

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

- Una persona tocca **Crea un cervello** e condivide il link (o il codice).
- L'altra apre il link, o inserisce il codice, e le due metà si uniscono.
- Su iPhone: Safari → Condividi → **Aggiungi alla schermata Home**. Fallo *prima* di creare o unirti a un cervello: l'app installata ha una memoria separata da Safari e risulterebbe un'altra persona.

## Cose da sapere

- **Anonimato.** L'identità è un ID anonimo salvato sul dispositivo. Se cancelli i dati del browser perdi l'accesso al cervello e serve crearne uno nuovo.
- **Non è cifrata end-to-end.** I messaggi restano nel database Supabase finché non scadono, e chi amministra il progetto può leggerli dalla dashboard. La cifratura lato client è il passo successivo naturale.
- **Screenshot.** Nessuna app web può impedirli.
- **Puntualità della cancellazione.** Il messaggio sparisce dallo schermo allo scadere delle 3 ore, e dal database entro 5 minuti. Il file allegato viene rimosso dallo Storage la prima volta che una delle due metà apre l'app dopo la scadenza.
- **Piano gratuito.** Supabase mette in pausa i progetti gratuiti inattivi per un certo periodo; se succede, va riattivato dalla dashboard.
- **Dividere il cervello** (menu sul logo) cancella conversazione e file per entrambi.
