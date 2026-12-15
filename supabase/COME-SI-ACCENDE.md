# Come si accende il catalogo

Guida da seguire una volta sola, in ordine. Al termine un cliente che paga
riceve da solo l'accesso al suo pannello.

Serve circa un'ora, tutto dal browser: non c'è niente da installare.

---

## 1. Crea il progetto Supabase

1. Vai su [supabase.com](https://supabase.com) e crea un account.
2. **New project** → nome `biolink-catalogo`, regione **Frankfurt** (la più
   vicina ai clienti italiani), e scegli una password del database: salvala.
3. Aspetta due minuti che il progetto sia pronto.

## 2. Crea le tabelle

1. Nel progetto: **SQL Editor** → **New query**.
2. Incolla tutto il contenuto di `supabase/schema.sql` e premi **Run**.
3. Deve rispondere *Success*. Se dà errore, fermati e mandami il messaggio:
   non proseguire, perché i permessi sono la parte che tiene separati i
   cataloghi dei clienti.

Da **Table Editor** ora vedi tre tabelle: `negozi`, `prodotti`, `attivazioni`.

## 3. Collega il sito

1. **Project Settings** → **API**.
2. Copia **Project URL** e la chiave **anon public**.
3. Aprili in `js/sb.js` e riempi:

```js
export const CONFIG = {
    url: "https://xxxxxxxx.supabase.co",
    chiave: "eyJhbGciOi..."
};
```

Questa chiave è pubblica per definizione: sta nel browser di chiunque visiti
il sito, ed è normale. Quello che protegge i dati sono i permessi impostati
al passo 2.

**La chiave `service_role`, invece, non va mai messa qui**: dà accesso
completo al database saltando ogni permesso. Sta solo tra i segreti del
webhook, al passo 5.

## 4. Imposta le email di accesso

1. **Authentication** → **Providers** → **Email**: lascia attivo, e
   disattiva *Confirm email* solo se vuoi che l'accesso sia immediato.
2. **Authentication** → **URL Configuration**:
   - *Site URL*: `https://biolinkstudio.it`
   - *Redirect URLs*: aggiungi `https://biolinkstudio.it/pannello`
### Il servizio di invio (obbligatorio prima di vendere)

Le email di prova di Supabase sono limitate a **2-3 all'ora**: bastano tre
clienti nello stesso pomeriggio e il terzo non riceve niente. Va collegato un
servizio di invio proprio.

**Configurazione attuale: Gmail** con l'account `biolinkstudio@gmail.com`.

1. Su quell'account: **myaccount.google.com/security** → attiva la *Verifica
   in due passaggi* (senza, il passo dopo non esiste).
2. **myaccount.google.com/apppasswords** → crea una password per l'app,
   nome `Supabase`. Sono 16 caratteri: non è la password dell'account ed è
   revocabile da sola.
3. Supabase → **Authentication → Emails → SMTP Settings** → *Enable Custom
   SMTP*:

   | Campo | Valore |
   |---|---|
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | `biolinkstudio@gmail.com` |
   | Password | i 16 caratteri del passo 2 |
   | Sender email | `biolinkstudio@gmail.com` |
   | Sender name | `BioLink Studio` |

4. **Authentication → Rate Limits** → email all'ora: da 2 a **100**. Senza
   questo, il tetto resta quello di prima anche con l'SMTP collegato.

Gmail regge circa **500 mail al giorno**: abbondante per i primi clienti.

**Quando passare a Resend**: se superi le 500 al giorno, o quando vuoi che il
mittente sia `noreply@biolinkstudio.it` invece di un Gmail. Si cambiano solo
i campi qui sopra, il codice non si tocca. Resend chiede in più tre record
DNS sul dominio.

## 5. Pubblica il webhook

Serve la CLI di Supabase, una volta sola:

```bash
npm i -g supabase
supabase login
supabase link --project-ref IL-TUO-REF     # sta nell'URL del progetto
supabase functions deploy sellauth-webhook --no-verify-jwt
```

Poi imposta i segreti — **Project Settings → Edge Functions → Secrets**:

| Nome | Valore |
|---|---|
| `SELLAUTH_WEBHOOK_SECRET` | una stringa lunga a caso, inventala tu |
| `SITO_URL` | `https://biolinkstudio.it` |

`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` ci sono già di default.

## 6. Collega SellAuth

Nel pannello SellAuth, tra le impostazioni del negozio, aggiungi un webhook:

- **URL**: `https://IL-TUO-REF.supabase.co/functions/v1/sellauth-webhook`
- **Evento**: ordine completato / pagamento riuscito
- **Header**: `x-webhook-secret` con lo stesso valore del passo 5

## 7. Prova prima di vendere

Fai un ordine di prova (SellAuth ha la modalità test, oppure crea una
variante da 1€ e comprala tu). Devono succedere tre cose:

1. In **Table Editor → attivazioni** compare una riga con `esito = creato`.
2. In **Authentication → Users** c'è il nuovo utente con la tua email.
3. Ti arriva l'email di invito: cliccando il link scegli la password, e da
   quel momento entri in `/pannello` con email e password.

Se una delle tre non succede, guarda **Edge Functions → sellauth-webhook →
Logs**: la funzione registra il motivo dell'errore anche nella tabella
`attivazioni`, così un cliente che ha pagato senza ricevere niente è
sempre rintracciabile.

---

## Indirizzo pubblico del catalogo

Per ora la vetrina di un cliente sta su `biolinkstudio.it/s/nome-negozio`.

Per avere `shop.biolinkstudio.it/nome-negozio` come promesso sulla pagina di
vendita servono due cose lato hosting:

1. un record DNS `shop` che punta allo stesso sito;
2. il dominio aggiunto come alias nel pannello dell'hosting, e una regola di
   riscrittura che mandi `shop.biolinkstudio.it/*` su `/pages/negozio.html`.

Finché non è fatto, sulla pagina TCG conviene scrivere l'indirizzo nella
forma che funziona davvero.

---

## Cosa manca ancora

Onestà su dove siamo: quanto sopra copre account, catalogo e vetrina. Non
c'è ancora:

- modifica dei dati del negozio dal pannello (nome, bio, orario della live):
  oggi si cambiano da Table Editor;
- riordino manuale dei prodotti (il campo `ordine` esiste ma non è usato);
- ridimensionamento delle foto al caricamento: una foto da 5 MB viene
  salvata così com'è e appesantisce la vetrina.
