---
title: "Safata de factures"
description: "Enviar factures i tiquets per correu a l'adreça de l'entitat, i revisar-los a la safata per convertir-los en factures rebudes o despeses."
product: esstrapis
manual: usuari
module: diners
order: 42
roles: [projects]
routes: ["/safata-factures", "/factures-rebudes", "/document/:id/:type"]
lang: ca
updated: 2026-12-16
---
# 42. Safata de factures

> Permís necessari: `projects` (qui veu **Diners › Despeses**)

Cada entitat té una **adreça de correu per a les factures**, del tipus `factures+entitat@esstrapis.org`.
Una factura o un tiquet que s'hi envia (en PDF o en foto) no es converteix en una despesa
de cop: va a la **Safata de factures**, on espera que algú la revisi. En revisar-la s'obre el formulari de sempre,
ja omplert amb el que s'ha llegit del fitxer i amb el fitxer adjunt. Fins que no es desa, no compta enlloc: ni a la
Tresoreria, ni a l'IVA, ni als projectes.

Així, qui rep una factura (una sòcia de viatge, la gestoria, la mateixa proveïdora) només l'ha de reenviar, i qui
porta els comptes la registra quan li va bé.

## Abans de començar

- La safata és a **Diners › Despeses**, amb el botó **Safata**. Quan hi ha factures per revisar, el botó és groc i
  en diu quantes.

  ![El botó «Safata» a Despeses](img/42-safata-factures/01-boto-safata.png)

- L'adreça surt a dalt de la safata, amb el botó **Copia**. Val la pena desar-la com a contacte al mòbil.
- Per llegir les dades del fitxer, l'entitat ha de tenir activat el lector de PDF (**Configuració general ›
  Opcions**, vegeu [34](34-configuracio-general.md)). Sense el lector, la factura arriba igualment a la safata, però
  sense dades: el fitxer queda adjunt i les dades s'omplen a mà.

## Pas a pas

### 1. Enviar una factura per correu

S'envia un correu a l'adreça de l'entitat amb la factura **adjunta**: un PDF o una foto (JPG, PNG o WebP). Cada
fitxer adjunt es converteix en una entrada de la safata; un mateix correu en pot portar uns quants (fins a 10, de
20 MB com a màxim cadascun). L'assumpte i el text del correu es guarden amb l'entrada.

Al **text del correu** es poden afegir dues indicacions, cadascuna en una línia:

| Línia | Què fa |
|---|---|
| `projecte: 2026-001` | Proposa el projecte. Val el codi del projecte (el que va entre claudàtors, si l'entitat fa servir [sèries de projecte](35-taules-auxiliars.md#les-sèries-de-projecte)) o el nom sencer. |
| `tipus: despesa` | Proposa una **despesa** en comptes d'una factura (un tiquet, una quota…). |

Sense `tipus:`, l'entrada és una **factura** rebuda. Els tiquets d'àpats de dietes (un dinar, un
sopar) són **despeses**: `tipus: dieta` també en fa una despesa. Les **dietes** de l'aplicació són de
quilometratge i es fan a mà amb **Nova dieta** (vegeu [19](19-factures-rebudes.md#4-altres-despeses-i-dietes)).

Les dues indicacions només proposen: a la safata es pot canviar tot abans de desar.

Els correus arriben a la safata al cap de **5 minuts** com a molt.

### 2. Qui pot enviar factures

Les persones usuàries de l'aplicació (les que no estan bloquejades) sempre poden enviar factures des de la seva
adreça. Per acceptar-ne d'altres remitents, com la gestoria o una proveïdora que factura cada mes, cal fer clic a
**Qui pot enviar** i escriure'ls, una adreça per línia. Una línia com `@proveidora-demo.coop` accepta tot el domini.
Després, **Desa**.

![Els remitents acceptats](img/42-safata-factures/03-qui-pot-enviar.png)

Els correus que no compleixen alguna d'aquestes condicions no s'importen, i no s'avisa ningú:

- el remitent no és a la llista;
- no porten cap PDF ni cap foto (es mira el contingut del fitxer, no el nom);
- fan més de 30 MB;
- el servei de correu els ha marcat com a correu brossa;
- l'adreça del remitent no està verificada: el correu ha de venir de debò del domini que diu (signatura DKIM o
  SPF). Els correus de Gmail, Outlook, Proton i la majoria de proveïdors ja ho estan.

Si una factura enviada no arriba a la safata, cal mirar primer aquesta llista.

### 3. La safata

![La safata amb tres factures per revisar](img/42-safata-factures/02-safata.png)

Té tres pestanyes: **Pendents**, **Revisades** i **Descartades**. Per a cada entrada mostra:

| Columna | Què és |
|---|---|
| **Rebuda** | Quan va arribar el correu. |
| **Tipus** | **Factura** o **Despesa**, segons la línia `tipus:` del correu. |
| **Remitent** | Qui l'ha enviat i l'assumpte del correu. |
| **Fitxer** | El fitxer adjunt; es pot obrir per veure'l. |
| **Proveïdora**, **Núm.**, **Data**, **Total** | El que s'ha llegit del fitxer. «(nova)» vol dir que la proveïdora no és als contactes. |
| **Projecte** | El projecte de la línia `projecte:`. En vermell i amb un interrogant si no s'ha trobat cap projecte amb aquell codi. |

La icona vermella vol dir que no s'han pogut llegir les dades del fitxer. Passant-hi per sobre se'n veu el motiu.

### 4. Revisar una factura

**Revisa** obre una factura rebuda nova, amb un avís a dalt que diu de quin correu ve. Primer surt la finestra
**Factura extreta** amb el que s'ha llegit: la proveïdora (i si s'ha trobat als contactes), el número, la data, el
total i les línies.

![Les dades llegides de la factura](img/42-safata-factures/05-factura-extreta.png)

**Aplica les dades** omple el formulari. El fitxer ja és a **Adjunts**, i el projecte, si el correu en portava, ja
és a **Projectes**.

![La factura omplerta, amb el fitxer adjunt](img/42-safata-factures/06-factura-revisada.png)

Cal revisar les dades i assignar la factura a una línia de despesa del projecte, com qualsevol factura rebuda (vegeu
[19. Factures rebudes](19-factures-rebudes.md#1-registrar-una-factura-rebuda)). En **Guardar**, l'entrada passa a
**Revisades**, lligada a la factura que s'ha creat.

Si no es desa (perquè falta alguna dada o es tanca la pàgina), l'entrada continua a **Pendents** i es pot tornar a
revisar més tard.

### 5. Una despesa

Les entrades de tipus **Despesa** obren una despesa nova en comptes d'una factura, amb les dades llegides, el
projecte i el fitxer igual. Els tiquets d'àpats de dietes es registren així.

### 6. Canviar el tipus, tornar a llegir o descartar

El menú del costat de **Revisa** permet:

- **Revisa com a factura / despesa**: si la línia `tipus:` faltava o era equivocada.
- **Torna a llegir**: només surt si no s'han pogut llegir les dades. Torna a enviar el fitxer al lector, per
  exemple si el servei no responia.
- **Descarta**: per a correus que no són factures (un pressupost, una factura duplicada…). L'entrada passa a
  **Descartades**, on **Recupera** la torna a **Pendents**.

![El menú d'accions d'una entrada](img/42-safata-factures/04-accions.png)

### 7. Les revisades

A **Revisades** hi ha les entrades que ja s'han convertit en factura o despesa. L'enllaç de la dreta obre
el document creat.

![Les entrades revisades](img/42-safata-factures/07-revisades.png)

## També sense la safata: el fitxer llegit queda adjunt

Quan es fa una factura o una despesa nova a mà i es fa servir **Omple dades a partir de PDF o foto** (vegeu
[19](19-factures-rebudes.md#2-omplir-les-dades-a-partir-del-pdf-o-duna-foto)), la finestra **Factura extreta**
porta la casella **Adjunta … al document**, marcada.

![La casella per adjuntar el fitxer llegit](img/42-safata-factures/08-omple-dades-adjunta.png)

Amb la casella marcada, **Aplica les dades** també afegeix el fitxer als **Adjunts**. Ja no cal pujar-lo una
altra vegada després de desar.

![El fitxer llegit, ja adjunt](img/42-safata-factures/09-omple-dades-adjunt.png)

## Errors freqüents

- **La factura no arriba.** El remitent no és a **Qui pot enviar**, el correu no portava el fitxer adjunt (un
  enllaç de descàrrega no serveix), era un fitxer d'un altre tipus (un Word, un ZIP) o feia més de 30 MB. També
  cal esperar fins a 5 minuts.
- **Avís «no s'ha pogut treure de la safata» en desar.** La factura s'ha desat, però l'entrada continua a
  **Pendents**: cal descartar-la a mà, perquè no es registri dues vegades.
- **El projecte surt en vermell.** El codi de la línia `projecte:` no és de cap projecte. Es tria el projecte al
  formulari en revisar-la.
- **Una factura enviada dues vegades.** Si és el mateix correu (reenviat pel servidor), només s'importa una
  vegada. Si són dos correus diferents amb la mateixa factura, en surten dues entrades: es descarta la sobrant.
- **Les dades llegides no són correctes.** El lector s'equivoca de tant en tant, sobretot amb fotos borroses. Cal
  revisar sempre el número, la data i els imports abans de desar.
