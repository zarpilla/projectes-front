---
title: "Imputar hores dedicades"
description: "Apuntar cada dia les hores dedicades a cada projecte, amb el calendari, la taula o el comptador."
product: esstrapis
manual: usuari
module: hores
order: 13
roles: [hours]
routes: ["/dedicacio"]
lang: ca
updated: 2026-10-18
---
# 13. Imputar hores dedicades

> Permís necessari: `hours`

Cada persona apunta les **hores** que dedica a cada projecte, dia a dia: és el que s'anomena **imputar
hores**. Amb aquestes hores ESSTRAPIS calcula el cost real dels projectes (hores × cost per hora), el saldo
d'hores de cada persona i els informes de dedicació. La pantalla és **Projectes › Hores**, vista **Mes**.

## Abans de començar

- Cal el permís **Hores** (`hours`). Qui només té aquest permís entra directament en aquesta pantalla i
  veu les seves hores.
- Els projectes han d'existir i estar en un estat que admeti hores (normalment, actius). Els **tipus de dedicació** (per exemple, *H1 facturable*, *H2
  gestió i estructura*) es configuren a **Administració › Taules auxiliars**.
- Per importar hores d'un calendari, la persona ha de tenir l'adreça del seu calendari **iCal** a la fitxa
  (**El meu compte**).

## La pantalla

![Les hores d'una persona en un mes, en forma de calendari](img/13-imputar-hores/01-calendari.png)

**Filtres de dalt**: **Persona** (en entrar, la persona que ha entrat; amb la creu es buida per veure les de
tothom), **Projecte** i el període: les fletxes ‹ › canvien de mes, **Avui** torna al d'ara, i
**Mes** o **Interval** (dues dates qualssevol, per exemple un trimestre o un any sencer).

**Barra d'eines**:

- **Total**: les hores del període filtrat.
- **Calendari** / **Taula** / **Tot**: la forma de veure les hores (vegeu més avall).
- **Per persona** / **Per projecte**: de quin color surt cada entrada al calendari.
- **Tipus**: **Festius**, **Absències** i **Projectes**, que es poden encendre i apagar per separat per veure
  només una part (per exemple, només les absències per veure les vacances de tothom d'un cop d'ull). Les hores
  totals no canvien, i l'elecció es recorda en aquest navegador.
- **Exporta**: les hores en un full de càlcul. **Importa .ics**, **Mou hores** i **Festiu/Absència**:
  vegeu més avall.
- **Afegeix hores**, al final de la fila dels filtres (com a Setmana i Dia): una entrada nova.
- **Fitxa l'entrada**, a dalt al costat de les vistes: vegeu *Comptador de temps* més avall.
- **?**, al costat de les vistes: una guia curta de les quatre vistes. Surt sola la primera vegada que s'entra a
  Hores, i amb aquest botó es pot tornar a veure.

Al calendari, cada dia mostra les seves entrades (*projecte - persona - hores*) i, a dalt a la dreta, la
suma del dia. A diumenge hi ha la suma de la setmana. Els festius surten en vermell. Les fletxes canvien de
mes.

Al **mòbil**, el calendari no té espai per als noms: cada dia mostra la suma i una ratlla del color de cada
entrada. A sota hi ha la llista del mes, per setmanes i dies, amb el nom sencer del projecte i les hores de
cada entrada. Tocant un dia del calendari, la llista hi salta (si el dia no té hores, s'obre el formulari **Hores**).
Tocant una entrada s'obre per canviar-la, i el **+** de cada dia hi afegeix hores.

## Pas a pas

### 1. Afegir hores

1. Clicar un dia del calendari (o **Afegeix hores**). S'obre el formulari **Hores**: un panell al costat del
   calendari (el mateix a les vistes Mes, Setmana i Dia), o una finestra en una pantalla estreta.
2. Omplir:

   | Camp | Què vol dir |
   |---|---|
   | **Data** | El dia. |
   | **Hores** | Les hores dedicades (amb decimals: 1,5 és una hora i mitja). Amb entrada i sortida, són les que hi ha entre totes dues. |
   | **Entrada**, **Sortida** | Opcionals. Buides, les hores queden «Sense hora». Amb l'entrada, les hores tenen el seu tram al registre de jornada; sense sortida, acaben a l'entrada més les hores. |
   | **Projecte** | S'escriu una part del nom i es tria. Només hi surten els projectes en un estat que admet hores (normalment, els actius). |
   | **Persona** | Qui ha fet les hores (per defecte, la persona del filtre). |
   | **Descripció** | Què s'ha fet (opcional, però ajuda a l'hora de justificar). |
   | **Tipus dedicació** | El tipus de feina. Si el projecte en té un per defecte, ja surt marcat. |
   | **Funció**, **Tasca** | Només surten si el projecte té funcions o tasques: per classificar les hores. |

3. **Desa** (a la finestra, **D'acord**). Surt l'avís **Guardat** i l'entrada apareix al calendari.

![Una entrada nova](img/13-imputar-hores/03-nova.png)

### 2. Canviar o esborrar unes hores

Clicant una entrada del calendari s'obre el mateix panell amb les seves dades, i l'entrada queda marcada al
calendari. Es canvien (també el projecte) i es fa **Desa**, o **Esborra** per treure-la (amb el seu tram del
registre de jornada, si en té). Esborrant l'entrada i la sortida, el tram surt del registre de jornada i les
hores queden «Sense hora».

Les hores entrades des d'un esdeveniment del calendari (Google o iCal) obren el formulari amb l'hora de
l'esdeveniment, i en desar-les tenen el seu tram al registre de jornada.

#### Els esdeveniments del calendari al costat de les hores

Amb l'interruptor **Calendari** encès (el navegador se'n recorda), les vistes Mes, Setmana i Dia mostren els
esdeveniments del calendari de la persona que encara no tenen hores: a Setmana i Dia, en una columna ratllada
a la dreta de cada dia, a la seva hora (els de tot el dia, a la fila de dalt); a Mes, dins de cada dia.
L'interruptor només surt si la persona té calendari (el seu iCal, o el Google de l'entitat).

A la columna, cada esdeveniment diu també el projecte que el seu títol anomena, amb les mateixes regles que
**Importa .ics**: la primera paraula, o el codi entre claudàtors (per exemple *[TERRAPRIMS] Jornada*).

Fent clic en un esdeveniment, el panell mostra el títol, l'hora, el lloc i la descripció, i aquest
**Projecte**, que es pot canviar:

- **Afegeix registre** apunta les hores en aquell moment, amb el seu tram al registre de jornada a l'hora de
  l'esdeveniment. Cal un projecte: si el títol no n'anomena cap, primer s'ha de triar.
- **Edita i afegeix** obre el formulari **Hores** omplert amb l'esdeveniment, per canviar-hi el que calgui
  abans de desar (també per als esdeveniments de tot el dia, que no tenen hora).

L'esdeveniment desapareix de la columna quan ja té hores. El calendari es llegeix un mes de cop i es guarda
uns minuts: el botó de fletxa al costat de l'interruptor el torna a llegir.

![Editar una entrada](img/13-imputar-hores/02-editar.png)

### 3. Les altres vistes

- **Taula**: les entrades agrupades per dia (del més recent al més antic), amb el total del dia, el projecte,
  la persona, les hores i la descripció. Cada fila té **Esborra**, i clicant-la s'edita.

  ![La vista Taula](img/13-imputar-hores/04-taula.png)
- **Tot**: el calendari amb totes les entrades del dia desplegades.

  ![La vista Tot](img/13-imputar-hores/05-tot.png)

### 4. Comptador de temps

Per cronometrar una feina mentre es fa, hi ha un sol botó a dalt de les quatre vistes d'**Hores** (Mes,
Setmana, Dia i Registre), sempre per a la persona que ha entrat:

1. **Fitxa l'entrada** obre un tram del [registre de jornada](14-registre-jornada.md) amb l'hora d'ara. El
   botó passa a mostrar el temps que porta i el projecte.
2. Clicant el temps es pot triar el **Projecte** i la **Descripció** i, un cop hi ha projecte, el **Tipus
   dedicació**, la **Funció** i la **Tasca**, com al formulari d'hores (i canviar-los mentre corre).
3. **Fitxa la sortida** tanca el tram. Si té projecte, aquell temps queda com a hores dedicades al projecte;
   si no, queda com a temps fitxat sense projecte.

(Abans hi havia el botó **Comptador**. Un comptador que ja estigués en marxa encara surt a la vista **Mes**
com a **Activitat actual** i s'acaba com abans, amb **Fi de l'activitat**.)

### 5. Moure hores d'un projecte a un altre

Quan s'han imputat hores al projecte equivocat:

1. Filtrar per la **Persona**, el **Projecte** d'origen i les dates.
2. **Mou hores** (només s'activa amb un projecte al filtre) i triar el **Projecte destí**.
3. **Moure**. Totes les hores filtrades passen al projecte destí (*Actualitzat!*).

![Moure hores](img/13-imputar-hores/06-moure.png)

### 6. Festius i vacances

**Festiu/Absència** obre **Entrada absència**: la **Data** (i la **Data Final** si són dies seguits), la **Persona**
(per defecte, la del filtre) i el **Tipus**: les absències (**Vacances**, **Lliure Elecció**, **Permís
retribuït**, **Baixa per incapacitat temporal**…) i els festius de cada persona, com el **Festiu Local**. Els
tipus es configuren a **Taules auxiliars** (vegeu [35](35-taules-auxiliars.md)). Aquests dies no compten com a
jornada a treballar al saldo d'hores (vegeu [16. Saldo d'hores](16-saldo-hores.md)).

Els festius de tothom (**Festiu Estatal**, **Festiu Catalunya**, els de l'organització) surten al calendari amb
*TOTES*, i s'afegeixen, canvien o esborren a **Taules auxiliars › Calendari › Festius de totes**. Fent-hi clic
al calendari d'hores es veuen en només lectura, amb l'enllaç a aquesta taula per a les persones
administradores.

![Afegir un festiu o vacances](img/13-imputar-hores/08-festiu.png)

### 7. Importar d'un calendari

**Importa .ics** llegeix el calendari personal (iCal) de la persona filtrada i mostra les seves cites del
període com a entrades pendents, perquè se'ls assigni un projecte i es desin una a una. Si la persona no té
calendari, ho avisa: *La usuària no te un calendari de tipus iCal definit*.

## Preguntes freqüents

**No veig cap hora.** Comproveu la **Persona**: si està buida i no hi ha cap projecte triat, la pantalla
demana *Tria una persona, o «Totes», per veure'n les hores*. Comproveu també les dates i el mes del
calendari.

**No trobo el projecte al panell.** Només hi surten els projectes en un estat que admet hores
(normalment, els actius). Si el projecte està tancat, cal parlar amb qui el coordina.

**He imputat hores al projecte que no tocava.** Obriu l'entrada i canvieu-ne el projecte, o feu servir **Mou
hores** si n'hi ha moltes.

## Vegeu també

- [14. Registre de jornada](14-registre-jornada.md)
- [15. Persones i jornades laborals](15-persones-jornades.md)
- [16. Saldo d'hores i hores anuals](16-saldo-hores.md)
- [26. Informes de dedicació](26-informes-dedicacio.md)
