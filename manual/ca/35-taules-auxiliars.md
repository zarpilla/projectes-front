---
title: "Taules auxiliars"
description: "Les llistes que omplen els desplegables de l'aplicació i com s'adapten a cada entitat."
product: esstrapis
manual: usuari
module: administracio
order: 35
roles: [admin]
routes: ["/administracio/*"]
lang: ca
updated: 2026-11-06
---
# 35. Taules auxiliars

> Permís necessari: `admin`

Les **taules auxiliars** són les llistes que omplen els desplegables de l'aplicació: estats de projecte, tipus de
despesa, sèries, comptes bancaris… Cada entitat les adapta a la seva manera de treballar. Són a **Administració ›
Taules auxiliars**.

![Les taules auxiliars](img/35-taules-auxiliars/01-estats-projecte.png)

## Com funcionen

A l'esquerra, les llistes agrupades (amb logística, també la de **Tarifes de ruta**); a la dreta, la llista triada amb un buscador (**Cerca**). A cada fila, el
llapis l'edita i la paperera l'esborra. **Crear …** (per exemple, **Crear estat de projecte**) n'afegeix una.

Cada registre s'edita en una fitxa amb **Guardar** i **Cancel·lar**:

![Un estat de projecte](img/35-taules-auxiliars/02-estat-fitxa.png)

No es pot esborrar un registre que ja es fa servir (un estat que tenen projectes, una sèrie amb factures…). Si ja no
cal, es pot canviar de nom o deixar de fer-lo servir.

## Les llistes

**Projectes**

| Llista | Què és |
|---|---|
| **Àmbits de projecte** | Les àrees de l'entitat (filtre de la llista de projectes i informes). |
| **Estats de projecte** | Actiu, Tancat, Sol·licitat… Cada estat diu si **Admet hores** (s'hi poden imputar hores) i si **Admet documents** (s'hi poden assignar factures). |
| **Probabilitats de projecte** | Per als projectes no aprovats (s'usen a la previsió econòmica i de dedicació). |
| **Tipus de projecte** | Classificació lliure dels projectes. |
| **Sèries de projecte** | Les numeracions dels projectes, com *[2026-001] Nom* (vegeu més avall). Sense cap sèrie, els projectes no es numeren. |
| **Estratègies** | Les línies estratègiques de l'entitat (informe d'estratègies). |
| **Tipus de dedicació** | La classificació de les hores (H1 facturable, H2 gestió…). |
| **Estats de tasca** | Les columnes del tauler de tasques; l'última és la d'acabades. Vegeu [10. Tasques](10-tasques.md). |
| **Temes de tasca** | Una segona manera d'agrupar les tasques, a més de l'estat (àrees, línies de feina…): columnes del tauler per tema, grups i filtre de la llista. L'**Ordre** és el de les columnes. Vegeu [10. Tasques](10-tasques.md). |

**Diners**

| Llista | Què és |
|---|---|
| **Comptes bancaris** | Nom i IBAN de cada compte (tresoreria, factures). |
| **Mètodes de pagament** | Transferència, rebut… (factures emeses i rebudes). |
| **Sèries** | Les numeracions de factures, despeses i pressupostos (vegeu més avall). |
| **Tipus de despesa** | Amb el seu IVA per defecte (línies de despesa dels projectes, factures rebudes). |
| **Tipus d'ingrés** | Amb el seu IVA per defecte (línies d'ingrés dels projectes, altres ingressos). |

**Calendari**: **Anys** (vegeu [36](36-inici-any-manteniment.md)), **Festius d'usuari** (el màxim de dies de
vacances i de lliure elecció d'una persona en un any, quan és diferent del general), **Festius de totes** (els
festius de tothom: és l'únic lloc on s'afegeixen, canvien o esborren), **Tipus de festiu** (Festiu Estatal,
Festiu Catalunya, Festiu Local…) i **Tipus d'absència** (Vacances, Lliure Elecció, Permís retribuït, Baixa per
incapacitat temporal…). Cada tipus de festiu diu si és **Personal** (s'apunta a una persona, amb el botó
**Festiu/Absència** d'Hores, com el festiu local; si no, és un festiu de tothom, que s'afegeix a **Festius de totes**);
les absències són sempre d'una persona i s'apunten amb el mateix botó **Festiu/Absència**. Tots dos tenen el **Màxim de dies** a l'any (buit: sense
màxim) i es resten igual a **Hores anuals** i al **Saldo d'hores**. **Hores de jornada laboral**: les jornades
completes que es poden triar a cada període de Persones (per exemple, *Jornada de 7 h*). Un cop creada, se'n pot
canviar el nom però no les hores, i no es pot esborrar si algun període la fa servir.

![Els tipus de festiu](img/35-taules-auxiliars/06-tipus-festiu.png)

**Logística** (només amb el mòdul de comandes): **Tarifes de ruta**, el preu del transport d'una comanda segons el
pes:

- **Rutes**, **Recollida** i **Tipus d'entrega**: a quines comandes s'aplica la tarifa (buit: a totes).
- **Menys de 10 kg**: un preu fix.
- **A 10 kg**, **A 20 kg** … **A 60 kg**: el preu a cada pes; entre dos trams, el preu es calcula proporcionalment.
- **Cada kg de més de 60**: per sobre de 60 kg, el preu de 60 kg més aquest import per cada kg.
- **Per línia de punt de recollida**: es suma per cada línia que va a un punt de recollida.

Al mateix grup, **Categories d'incidència** (només el permís `admin`): les causes que es trien en obrir una
incidència (*Paquet perdut*, *Retard en l'entrega*, *Altres causes*…). Cada categoria té un **Nom** i un **Ordre**
(la posició a la llista, les més petites primer). Mentre n'hi hagi alguna, la categoria és obligatòria en totes
les incidències noves (vegeu [32](32-incidencies-contacte.md)).

**Contactes**: **Tipus de contacte** (clienta, proveïdora, intercooperació…), **Formes jurídiques**, **Regions**
(l'àmbit territorial dels projectes), **Sectors** i **Entitats socials**.

## Les sèries

![Les sèries](img/35-taules-auxiliars/03-series.png)

Cada sèrie té un **Nom** (que fa de prefix: *2026* dona *2026-001*), els **Zeros a l'esquerra** del número, el
**Número de factura** (l'últim número fet) i si és **Rectificativa** (les factures rectificatives han de tenir la
seva pròpia sèrie). Normalment es fa una sèrie nova cada any (vegeu [36](36-inici-any-manteniment.md)).

## Les sèries de projecte

Una sèrie de projecte numera els projectes que la fan servir: el projecte es diu amb el codi de la sèrie, el
número i el nom, per exemple *[2026-013] Taller de cuina de proximitat*. Quan n'hi ha almenys una d'activa, el
formulari del projecte demana la **Sèrie** abans del **Codi** (vegeu
[04. Crear i editar un projecte](04-crear-editar-projecte.md#projectes-numerats-amb-una-sèrie)).

![Les sèries de projecte](img/35-taules-auxiliars/07-series-projecte.png)

![Una sèrie de projecte](img/35-taules-auxiliars/08-serie-projecte-fitxa.png)

| Camp | Què vol dir |
|---|---|
| **Codi** * | El codi de la sèrie, per exemple *2026*. Ha de ser únic. |
| **Caràcter inicial** i **Caràcter final** | Opcionals: el que va abans i després del número. Amb *[* i *]*, el projecte es diu *[2026-001] Nom*; sense, *2026-001 Nom*. |
| **Zeros a l'esquerra** | Les xifres del número: amb 3, *001*. |
| **Últim número** | El número de l'últim projecte de la sèrie; el següent en tindrà un més. Es pot canviar per continuar una numeració que ja es feia servir (per exemple, posar-hi 40 perquè el projecte següent sigui el 41). |
| **Activa** | Desmarcada, la sèrie ja no surt per triar en els projectes nous; els que ja la tenen la conserven. |

El número el posa l'aplicació en desar el projecte, i no es pot escriure a mà. Si s'esborra l'últim projecte
d'una sèrie, el seu número queda lliure i el reaprofita el projecte següent; si se n'esborra un d'enmig, la
numeració queda amb un salt.

## Tipus de despesa i comptes bancaris

![Els tipus de despesa amb el seu IVA](img/35-taules-auxiliars/04-tipus-despesa.png)

![Els comptes bancaris](img/35-taules-auxiliars/05-comptes-bancaris.png)

## Vegeu també

- [34. Configuració general](34-configuracio-general.md)
- [36. Inici d'any i manteniment](36-inici-any-manteniment.md)
