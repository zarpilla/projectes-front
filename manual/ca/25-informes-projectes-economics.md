---
title: "Informes de projectes i econòmics"
description: "Els informes per analitzar el conjunt de projectes: panell, ingressos i despeses, previsions, preu hora."
product: esstrapis
manual: usuari
module: informes
order: 25
roles: [projects]
routes: ["/panell-projectes", "/panell-detall-economic", "/previsio", "/previsio-facturacio", "/panell-preu-hora", "/panell-estrategies", "/panell-intercooperacio"]
lang: ca
updated: 2026-10-18
---
# 25. Informes de projectes i econòmics

> Permís necessari: `projects`

El bloc **Informes** del menú reuneix les pantalles per analitzar el conjunt de projectes. Aquest capítol
explica les econòmiques:

| Informe | Per a què serveix |
|---|---|
| **Panell de projectes** | Com van tots els projectes: hores, ingressos, resultat previst i real. |
| **Ingressos/Despeses** | Els ingressos i despeses previstos i executats per mes, per projecte i per tipus. |
| **Preu hora** | Quant costa cada hora productiva, amb les despeses d'estructura. |
| **Previsió econòmica** | El resultat previst dels pròxims anys. |
| **Previsió facturació** | Què cal facturar (i què s'hauria d'haver facturat). |
| **Estratègies** | Els projectes i les seves xifres per línia estratègica. |
| **Intercooperació** | Els projectes amb altres entitats. |

La majoria acaben amb una **taula dinàmica**: vegeu [24. Taules dinàmiques](24-taules-dinamiques.md). Els de
dedicació són al capítol [26](26-informes-dedicacio.md); **Previsió dedicació** al [09](09-planificacio-gantt.md#linforme-previsió-dedicació);
**Saldo hores** i **Hores anuals** al [16](16-saldo-hores.md); **Justificacions** i **Subvencions** al
[07](07-subvencions-justificacions.md).

## Panell de projectes

Filtre: **Estat projecte**.

![El panell de projectes](img/25-informes-projectes-economics/01-panell.png)

- Xifres: **Projectes** (i quants tenen hores fetes), **Ingressos reals** (sobre els previstos), **Resultat real**
  (i el previst) i **Hores fetes** (sobre les previstes).
- **Resultat previst i real per projecte**: els 12 projectes amb més pes, amb el resultat previst (gris) i el real
  (verd si és positiu, vermell si és negatiu). Tots dos ja resten el cost de les hores.
- **Hores fetes i previstes** per projecte; en taronja, els que ja n'han fet més de les previstes.
- **Resultat per àmbit** o per **Coordina** (el botó de dalt canvia l'agrupació).
- A sota, la taula dinàmica amb tots els projectes.

![Els gràfics de baix del panell](img/25-informes-projectes-economics/02-panell-grafics.png)

## Ingressos/Despeses

Filtres: **Estat projecte** (els botons, se'n poden triar diversos), **Any**, i **Totes** / **Previsió** /
**Execució** (quines dades). **Refrescar** torna a calcular.

![L'informe d'ingressos i despeses](img/25-informes-projectes-economics/03-ingressos-despeses.png)

- Xifres de l'executat amb el previst al costat: **Ingressos**, **Despeses** (factures i altres, amb l'IVA no
  deduïble), **Cost de les hores** i **Resultat**.
- **Ingressos i despeses per mes**: barres d'ingressos, despeses i hores de cada mes, i el resultat acumulat (la
  línia contínua és l'executat; la discontínua, el previst).
- **Resultat per projecte** (els 10 amb més pes) i **On van les despeses** (per tipus de despesa, amb les hores).
- A sota, la taula dinàmica i tres exportacions: **Exporta detall** (una fila per línia), **Exporta totals per
  any** i **Exporta totals**.

![Els gràfics per projecte i per tipus de despesa](img/25-informes-projectes-economics/04-ingressos-despeses-grafics.png)

## Preu hora

Filtres: **Any**, **Estat projecte**, **Previsió** / **Execució** i el **Marge** (%).

![El preu hora](img/25-informes-projectes-economics/05-preu-hora.png)

- **Preu hora**: el cost mitjà d'una hora de feina dels projectes, amb el marge.
- **Despeses directes**: les dels projectes (amb el cost de les hores).
- **Despeses indirectes**: les dels **projectes d'estructura** (gestió, local…), que es reparteixen entre els
  projectes segons el pes de les seves despeses directes.
- **Hores productives**: les hores dels projectes que no són d'estructura.
- **Distribució del preu hora**: quants projectes tenen cada preu hora; a baix, quants projectes tenen despeses però
  cap hora prevista.
- **Despeses d'estructura**: d'on surten les indirectes.

**Com es calcula** (també surt a la pantalla, amb les xifres):
Preu hora = (despeses directes + despeses indirectes) × (1 + marge) ÷ hores productives.

Serveix per decidir a quin preu cal pressupostar les hores perquè els projectes cobreixin també l'estructura.

## Previsió econòmica

Filtres: l'**Estat** i la **Probabilitat** dels projectes que compten, i la **Periodificació** (**No**, **Prevista**,
**Real**: si es fa servir la periodificació dels projectes, vegeu [05](05-fases-pressupost.md#la-pestanya-periodificació)).

![La previsió econòmica](img/25-informes-projectes-economics/06-previsio-economica.png)

- Xifres: el **Resultat previst** de l'any i del següent, les **Nòmines previstes** i el **Resultat** de tot el
  període.
- **Ingressos i despeses per any**: per a cada any, els ingressos i les despeses (nòmines, factures i despeses,
  IVA no deduïble), amb el resultat a dalt. Passant el ratolí per sobre d'un color se'n veu l'import i, en les
  despeses, quin percentatge són de les despeses de l'any.
- **Resum de la previsió**: la taula amb les mateixes xifres.

Un avís diu fins a quin any hi ha nòmines previstes: a partir d'aquí les despeses no inclouen el personal i el
resultat no és comparable.

La pestanya **Resum per projectes** mostra les mateixes xifres projecte per projecte, o agrupades per **Tipus de
projecte** o **Àmbit**, per a l'any triat o per a tots: els ingressos previstos, les factures i despeses, l'IVA no
deduïble i la **Despesa de nòmines que pot cobrir** cada projecte. Clicant el títol d'una columna la taula s'hi
ordena (els noms de la A a la Z, els imports del més gran al més petit); un segon clic inverteix l'ordre. «Sense
tipus» i «Sense àmbit» queden sempre al final, i l'ordre triat es manté en canviar l'agrupació o l'any.

Agrupant per **Tipus de projecte**, clicant un tipus es despleguen els seus projectes amb les seves xifres;
agrupant per **Àmbit**, un àmbit es desplega en els tipus de projecte que hi ha (no en els projectes). Tot surt
plegat d'entrada.

La pestanya **Resum periodificacions** mostra només els ingressos i les despeses periodificats de cada any, per
projecte, estat, tipus o àmbit, segons si a **Periodificació** trieu «Prevista» o «Real» (amb «No» queda buida).
Dues columnes d'ingressos i dues de factures i despeses separen els que **vénen de l'exercici anterior** dels que
**se'n van a l'exercici següent**; no es resten entre ells, ni en agrupar ni al total d'anys. Si un any té imports
avançats d'un any posterior, o que venen d'imports sense data, surten a part, com a «altres».

### Informe econòmic (Beta)

**Informes › Informe econòmic** és com la Previsió econòmica, amb tots els anys que tenen dades. **Previsió** pren
els imports previstos dels projectes; **Execució** i **Totes**, els executats. Amb **Hores dedicades**, «Nòmines» és
el cost de les hores dels projectes; amb **Cost real de nòmines**, les nòmines de Despeses. La pestanya **Gràfiques**
només es pot veure amb «Hores dedicades».

## Previsió facturació

Els ingressos previstos als projectes que encara no tenen factura. Filtres: l'horitzó (**Mes en curs**, **3
mesos**, **6 mesos**, **12 mesos**), el **Responsable** i l'estat dels **Projectes**. **Exporta** descarrega la llista.

![La previsió de facturació](img/25-informes-projectes-economics/07-previsio-facturacio.png)

- Xifres: **Endarrerit** (línies amb la previsió de factura ja passada), la **resta del mes**, els **mesos
  següents** i **Sense data** (línies sense **Previsió fac.** ni data de cobrament).
- Un avís compta els **projectes tancats amb ingressos sense factura**: o falta lligar-hi la factura o cal
  esborrar la previsió. **Mostra'ls** els afegeix a la llista.
- **Facturat i previst per mes** i **Endarrerit per responsable**.
- **Què cal facturar**: els projectes agrupats en **Endarrerit**, mes en curs, mesos següents i sense data, amb el
  responsable, la previsió de factura (i quant fa que ha passat), la base i el total amb IVA. La fletxa de cada
  projecte en mostra les línies.

![La llista del que cal facturar](img/25-informes-projectes-economics/08-previsio-facturacio-llista.png)

Aquest informe fa servir sempre la data d'avui.

## Estratègies

Filtre: **Estat projecte**. La taula dinàmica compta els projectes, les hores, els ingressos i el resultat per
**estratègia** (les línies estratègiques de l'entitat que es marquen a cada projecte, a **Dades**).

![Els projectes per estratègia](img/25-informes-projectes-economics/09-estrategies.png)

Un projecte pot tenir diverses estratègies: surt a cadascuna.

## Intercooperació

Filtre: **Estat projecte**. La taula dinàmica mostra els projectes amb entitats d'**intercooperació** (el camp
**Intercooperació** de cada projecte) i els seus imports, per entitat. Si cap projecte en té, diu *No hi ha dades
per a aquests filtres*.

## Preguntes freqüents

**Les xifres no quadren amb les d'un projecte.** Comproveu els filtres d'estat i d'any. Els totals dels projectes
es recalculen en segon pla uns minuts després de cada canvi.

## Vegeu també

- [24. Taules dinàmiques](24-taules-dinamiques.md)
- [26. Informes de dedicació](26-informes-dedicacio.md)
- [05. Fases i pressupost del projecte](05-fases-pressupost.md)
