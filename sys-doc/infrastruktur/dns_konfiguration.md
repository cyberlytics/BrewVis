# DNS Konfiguration brewvis.de (checkdomain + AWS)

Autor: Tobias Mödl  
Stand: Juni 2026

---

kurze Erklärung worum es hier geht: die Domain brewvis.de ist bei checkdomain.de registriert. damit man nicht immer die Amplify-URL tippen muss (sowas wie `main.d1oekk9yf682vx.amplifyapp.com`) sondern einfach brewvis.de, müssen ein paar DNS-Einträge gesetzt werden. außerdem braucht SES für den Mailversand auch eigene Einträge damit die Mails nicht direkt als Spam landen.

alles passiert bei checkdomain im DNS-Manager, AWS sagt einem was man eintragen soll.

---

## Teil 1 – Amplify Custom Domain

### wie man rankommt

Amplify Console → die App auswählen → links "Hosting" → "Custom domains" → "Add domain"

dort trägt man `brewvis.de` ein. Amplify zeigt dann eine Liste von DNS-Einträgen die man setzen muss. das sind meistens:

- ein CNAME für `www.brewvis.de` der auf die Amplify-URL zeigt
- ein TXT-Eintrag zur Verifizierung dass man die Domain wirklich besitzt
- manchmal auch ein CNAME für die Apex-Domain (also brewvis.de ohne www) – aber das geht bei manchen Registraren nicht weil Apex-Domains keine CNAMEs haben dürfen (hat mich anfangs verwirrt)

### was bei checkdomain eingetragen wurde

checkdomain hat einen eigenen DNS-Manager, erreichbar über Kundenkonto → Domain → DNS-Verwaltung

die Einträge sehen ungefähr so aus (die genauen Werte liefert Amplify):

| Typ   | Name                       | Wert                                       |
|-------|----------------------------|--------------------------------------------|
| CNAME | www                        | main.d1oekk9yf682vx.amplifyapp.com         |
| TXT   | _amazonses.brewvis.de      | "v=spf1 include:amazonses.com ~all"        |
| CNAME | _aws-validation.brewvis.de | irgendein-langer-hash.acm-validations.aws  |

der letzte CNAME ist für das SSL-Zertifikat (ACM macht das automatisch). dauert manchmal bis zu 30 Minuten bis das grün wird in Amplify, einfach warten.

### Apex-Domain Problem

wollte ursprünglich dass `brewvis.de` (ohne www) direkt funktioniert. checkdomain erlaubt aber keinen CNAME auf die Root-Domain. Amplify empfielt dafür eigentlich Route 53, wir nutzen aber checkdomain.

Lösung: in checkdomain gibt es eine "URL-Weiterleitung" Funktion. damit leitet `brewvis.de` einfach auf `www.brewvis.de` weiter. ist keine elegante Lösung aber funktioniert.

alternativ hätte man die Nameserver von checkdomain auf Route 53 umstellen können aber das wollte ich nicht, dann wandert alles zu AWS und der Überblick geht verloren.

### wann ist der Eintrag aktiv?

DNS braucht Zeit zum Propagieren, meist 10-60 Minuten. man kann auf https://dnschecker.org prüfen ob der CNAME schon überall sichtbar ist. in Amplify selbst steht der Status "Pending verification" bis alles durch ist.

---

## Teil 2 – SES Domain-Verifikation und Identitäten

### warum überhaupt

damit SES Mails von `noreply@brewvis.de` verschicken darf, muss AWS bestätigt bekommen dass uns die Domain gehört. das passiert wieder über DNS-Einträge.

außerdem empfiehlt AWS DKIM einzurichten (DomainKeys Identified Mail), damit die Mails nicht als Spam markiert werden. DKIM fügt eine digitale Signatur an jede Mail an.

### Schritt für Schritt in SES

1. AWS Console → SES (Simple Email Service) → "Verified identities"
2. "Create identity" → "Domain" auswählen → `brewvis.de` eingeben
3. DKIM aktivieren lassen (Easy DKIM, RSA-2048)
4. SES zeigt dann eine Liste von CNAME-Einträgen die bei checkdomain eingetragen werden müssen

die sehen so aus (Beispielwerte, die echten stehen in SES):

| Typ   | Name                                   | Wert                                |
|-------|----------------------------------------|-------------------------------------|
| CNAME | xxxxxxxxxxxxxxxx._domainkey.brewvis.de | xxxxxxxxxxxxxxxx.dkim.amazonses.com |
| CNAME | yyyyyyyyyyyyyyyy._domainkey.brewvis.de | yyyyyyyyyyyyyyyy.dkim.amazonses.com |
| CNAME | zzzzzzzzzzzzzzzz._domainkey.brewvis.de | zzzzzzzzzzzzzzzz.dkim.amazonses.com |

drei CNAME-Einträge für DKIM, alle nach demselben Schema. einfach 1:1 aus SES rauskopieren und bei checkdomain eintragen.

zusätzlich noch ein TXT-Eintrag für SPF:

| Typ | Name       | Wert                                |
|-----|------------|-------------------------------------|
| TXT | brewvis.de | "v=spf1 include:amazonses.com ~all" |

SPF sagt empfangenden Mailservern dass AWS-SES berechtigt ist Mails von unserer Domain zu schicken.

## aufgetretene Probleme

**CNAME auf Root-Domain nicht möglich**

checkdomain blockiert CNAMEs auf `@` (die Root-Domain). Amplify will das aber haben. Workaround: URL-Redirect von brewvis.de auf www.brewvis.de in checkdomain. nicht perfekt, macht aber keinen Unterschied für Nutzer.

**Amplify zeigt "SSL certificate pending" sehr lange**

der ACM-Validierungs-CNAME war richtig eingetragen, trotzdem hat Amplify fast eine Stunde gebraucht. Einfach abwarten, löst sich von selbst. man kann in AWS Certificate Manager auch direkt schauen ob das Zertifikat schon "Issued" ist.

**SPF und DKIM – wo ist der Unterschied**

- SPF (TXT-Eintrag): sagt welche Server Mails für diese Domain verschicken dürfen
- DKIM (CNAME-Einträge): signiert jede Mail kryptografisch, Empfänger kann prüfen ob Mail wirklich von uns kommt
- beide zusammen → Mails kommen nicht in den Spam

---

## Zusammenfassung DNS-Einträge die bei checkdomain gesetzt sind

| Typ   | Name                                | Zweck                          |
|-------|-------------------------------------|--------------------------------|
| CNAME | www                                 | Amplify Frontend               |
| CNAME | _aws-validation.brewvis.de          | SSL-Zertifikat (ACM)           |
| CNAME | xxxx._domainkey.brewvis.de (3x)     | SES DKIM-Signierung            |
| TXT   | brewvis.de                          | SPF für SES                    |
| MX    | brewvis.de                          | (optional, falls mal Postfach) |

die Weiterleitungen (brewvis.de → www, Catch-All für Mails) sind keine echten DNS-Einträge sondern checkdomain-interne Funktionen, die stehen separat im Kundenkonto.
