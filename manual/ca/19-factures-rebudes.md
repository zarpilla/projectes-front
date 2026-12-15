---
title: "Despeses: factures rebudes"
description: "Registrar les factures de proveïdores, les altres despeses i les dietes, i lligar-les als projectes."
product: esstrapis
manual: usuari
module: diners
order: 19
roles: [projects, hours]
routes: ["/factures-rebudes", "/document/:id/:type"]
lang: ca
updated: 2026-12-15
---
# 19. Despeses: factures rebudes

> Permís necessari: `projects` (les dietes pròpies també amb `hours`)

A **Diners › Despeses** es registren les **factures** que arriben de les proveïdores i les **altres
despeses** (sense factura) i **dietes** de quilometratge. Com els ingressos, cada despesa es lliga a un o
més projectes i, dins del projecte, a la línia de despesa prevista que paga.

## Abans de començar

- La proveïdora ha de ser un contacte (vegeu [11. Contactes](11-contactes.md)); si no hi és, el **+** del
  formulari en crea un.
- Les **sèries**, els **mètodes de pagament** i els **tipus de despesa** es configuren a **Administració ›
  Taules auxiliars**. Les tarifes de les dietes per quilòmetre (amb i sense IRPF) són a **Administració › Configuració general › Persones
  i dietes** (vegeu [34](34-configuracio-general.md)).

## La llista de despeses

![La llista de despeses d'un any](img/19-factures-rebudes/01-llistat.png)

- Filtres: **Cerca per codi**, **Any**, **Mes**, **Trimestre**, **Sèrie**, **Tipus**, **Pagada**,
  **Contacte** i **Projecte**.
- Totals: **Base**, **IVA**, **IRPF** i **Total**.
- Columnes: **Codi** (amb el tipus i el número de factura de la proveïdora), **Data**, **Contacte**,
  **Concepte**, **Projecte**, **Base**, **IVA**, **IRPF**, **Total** i **Pagada**.
- **Exporta**, **Nova dieta**, **Nova despesa** i **Nova factura**.

## Pas a pas

### 1. Registrar una factura rebuda

**Nova factura** obre el formulari.

![Una factura rebuda nova](img/19-factures-rebudes/04-nova-factura.png)

| Camp | Què vol dir |
|---|---|
| **Número** | El número intern, que s'assigna sol en desar segons la **Sèrie**. |
| **Sèrie** * | La numeració interna de les despeses. |
| **Emissió** * | La data de la factura. |
| **Venciment**, **Mètode de pagament** | Quan i com s'ha de pagar. |
| **Concepte del document** | Un concepte intern. |
| **Proveïdora** * | Qui factura. |
| **Número factura proveïdora** | El número que porta la factura de la proveïdora. |
| **Projectes** * | Els projectes a què correspon la despesa. |

A sota, les **Línies** (concepte, quantitat, preu, descompte, IVA i IRPF) amb els totals, i el **DETALL DEL
PROJECTE** per assignar la factura a la línia de despesa que paga: es marca **Fact.** a la línia i es clica
el botó **Assignar**, que passa a **Assignat** (com a les factures emeses, vegeu
[17](17-factures-emeses.md#1-fer-una-factura)). Després, **Guardar**.

Les factures rebudes no tenen esborrany: es poden canviar mentre siguin **Modificables**.

### 2. Omplir les dades a partir del PDF o d'una foto

En una factura nova, si l'entitat té activada l'opció (**Configuració general › Opcions**, vegeu
[34](34-configuracio-general.md)), **Omple dades a partir de PDF o foto** llegeix la factura i proposa la proveïdora
(si el NIF coincideix amb un contacte), el número, les dates i les línies. Abans d'aplicar-les, es mostren en
una finestra per revisar-les. Cal revisar sempre el resultat abans de desar. El fitxer s'envia a un servei extern
per llegir-lo. El fitxer llegit s'afegeix també als **Adjunts** (es pot desmarcar a la finestra).

Les factures també es poden enviar per correu a l'adreça de l'entitat: arriben a la **Safata** de Despeses, ja
llegides i amb el fitxer adjunt (vegeu [42. Safata de factures](42-safata-factures.md)).

Llegeix PDFs (també escanejats) i fotos JPG o PNG, per exemple fetes amb el mòbil. La foto ha de ser nítida, amb
la factura sencera i ben il·luminada: un número borrós es pot llegir malament, i això no sempre es detecta. Les
fotos HEIC de l'iPhone no es poden llegir directament: des del mòbil, el navegador ja les envia com a JPG.

### 3. Una factura rebuda

![Una factura rebuda](img/19-factures-rebudes/02-factura.png)

Al bloc **Pagament**, **Pagada** (i la data) quan s'ha pagat. El **PDF** és el document de la factura, si s'ha
adjuntat. Al detall del projecte, les línies pagades porten el número de la factura:

![Les línies de despesa del projecte amb les seves factures](img/19-factures-rebudes/03-factura-projecte.png)

### 4. Altres despeses i dietes

- **Nova despesa**: una despesa sense factura (una quota, una comissió bancària…). Té **Tipus**, **Sèrie**,
  **Emissió**, **Contacte**, **Projectes** i línies, i s'assigna al projecte igual. Al projecte surt amb la
  lletra **D**.
- **Nova dieta**: un desplaçament pagat per quilòmetres. Demana la **Persona**, el **Projecte**, el
  **Concepte** (el motiu, el dia, el lloc), els **Quilòmetres** i la **Data**, i amb **Crear Dieta** prepara la
  despesa amb dues línies: la part sense IRPF i la part amb IRPF, segons les tarifes de l'entitat.
- Totes dues tenen **Venciment**, com les factures: si la despesa no està pagada, Tresoreria la posa en aquesta
  data (sense venciment, en la d'emissió), i en assignar-la a una línia de despesa del projecte que no té
  **Previsió pag.**, la línia la pren.

![Una dieta nova](img/19-factures-rebudes/05-nova-dieta.png)

## Les dietes d'una treballadora

Una persona amb el permís **Hores** (sense **Projectes** ni **Admin**) també entra a **Diners › Despeses**,
però només per a les seves dietes:

- La llista mostra només les dietes que són seves. Té el botó **Nova dieta**, i no **Nova despesa** ni
  **Nova factura**.
- La dieta va sempre a nom seu. Cal que la seva usuària estigui vinculada al seu **contacte**: si no ho està,
  en desar surt un avís perquè l'oficina la vinculi.
- Tria el **projecte** entre els que admeten documents (l'estat del projecte té **Admet documents**). La
  **sèrie** és la de l'any de la dieta i no es pot canviar.
- L'IRPF de les línies, els imports i la numeració els posa el programa: l'IRPF és el del seu període de
  jornada (vegeu [15](15-persones-jornades.md)).
- Hi pot afegir els justificants (tiquets, factures del pàrquing…).
- El **pagament**, l'assignació a les **línies del projecte**, el **mètode de pagament**, les **notes
  internes** i el **PDF** són de l'oficina. Ella no veu les notes internes.
- Quan l'oficina la paga, encara que sigui només en part, o la bloqueja (**Modificable** apagat), la dieta
  queda **tancada**: ella la pot consultar, però ja no la pot canviar, esborrar ni afegir-hi justificants. El
  formulari ho avisa amb **Dieta tancada**.

L'oficina veu aquestes dietes a la llista de despeses com qualsevol altra, i les assigna i les paga des d'allà.

## Preguntes freqüents

**Una treballadora no pot desar la seva dieta.** Mireu si la seva usuària està vinculada a un contacte, si el
projecte admet documents i si hi ha la sèrie de l'any de la dieta (**Administració › Taules auxiliars ›
Sèries**).

**La factura no surt al projecte.** Comproveu que està assignada a una línia de despesa (**DETALL DEL
PROJECTE**).

**Les dades llegides del PDF no són correctes.** La lectura és una ajuda: corregiu-les a mà abans de desar.

## Vegeu també

- [05. Fases i pressupost del projecte](05-fases-pressupost.md)
- [17. Factures emeses](17-factures-emeses.md)
- [21. IVA i IRPF](21-iva.md) · [22. Tresoreria](22-tresoreria.md)
