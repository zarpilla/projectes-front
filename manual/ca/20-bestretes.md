---
title: "Bestretes (nòmines)"
description: "Les bestretes i nòmines de cada persona i mes, i com entren al cost dels projectes."
product: esstrapis
manual: usuari
module: diners
order: 20
roles: [projects]
routes: ["/bestretes"]
lang: ca
updated: 2026-10-18
---
# 20. Bestretes (nòmines)

> Permís necessari: `projects`

Les **bestretes** són el que la cooperativa paga cada mes a les persones sòcies treballadores a compte del
resultat de l'exercici; per a les persones assalariades, són les **nòmines**. A ESSTRAPIS hi ha una bestreta
per persona i mes, amb el salari, l'IRPF, la Seguretat Social i el cost total per a la cooperativa. És a
**Diners › Bestretes**.

El cost de les bestretes entra als projectes a través de les hores: cada hora imputada val el **cost per
hora** de la persona (vegeu [15. Persones i jornades laborals](15-persones-jornades.md)).

## Abans de començar

- La persona ha de tenir **jornada** definida a **Persones**, amb el salari i la Seguretat Social: d'aquí
  surten els imports de cada bestreta.
- Les bestretes de tot l'any per a tothom es poden crear de cop des de **Persones › Crear Bestretes**.

## La pantalla

Triar la **Persona** i l'**Any** (sense persona, la pantalla demana *Tria una persona*).

![Les bestretes d'una persona](img/20-bestretes/01-persona.png)

Xifres de dalt: **Total hores anuals laborables teòriques**, **Total hores treballades**, **Saldo hores
anual** (treballades − teòriques de tot l'any), **Saldo hores avui** i **Salari total** de l'any.

**Nòmines per mes**:

![Les bestretes mes a mes](img/20-bestretes/02-mesos.png)

| Columna | Què mostra |
|---|---|
| **Treballades**, **Teòriques** | Hores imputades i hores de jornada del mes. |
| **Saldo**, **Saldo acumulat** | La diferència del mes i la de l'any fins aquell mes. |
| **Salari** | El salari del mes segons la jornada. Si la bestreta desada té un altre import, surt el *teòric* i, en vermell, el que hi ha *a la nòmina*. |
| **Nòmina** | **Sense nòmina**, **Per pagar**, **Pagada en part** (té pagaments parcials que encara no arriben al net) o **Pagada**. |

Botons de cada mes:

- **Crea**: crea la bestreta del mes (si encara no n'hi ha).
- **Paga**: la marca com a pagada. Si ja tenia pagaments parcials, hi afegeix el que falta del net, amb la data de la nòmina.
- L'ull (**Mostra la nòmina**) l'obre en una pestanya nova.
- La paperera l'esborra. Si s'havia canviat a mà, ho pregunta abans.

### Pagues extres (14 pagues)

Si el període de jornada de la persona és de **14 pagues** (vegeu [15](15-persones-jornades.md) i
[34](34-configuracio-general.md)), després del mes de cada paga extra (juny i desembre si no s'han canviat) hi
ha una fila **Paga extra**, amb els mateixos botons. És una bestreta a part de la del mes: les dues conviuen.

- La paga extra es merita els mesos des de l'altra paga extra fins al seu mes: amb juny i desembre, la de juny
  de gener a juny i la de desembre de juliol a desembre; amb juliol i desembre, la de juliol de gener a juliol i
  la de desembre d'agost a desembre. Les dues cobreixen l'any una sola vegada. Si la persona ha estat tot aquest
  temps a 14 pagues, és un salari base sencer; si només una part, la part proporcional dels dies (i amb mitja
  jornada, la meitat).
- No porta la **quota fixa** de la Seguretat Social, que és mensual; la quota en % sí.
- També s'inclou al **Salari total** i es crea amb **Persones › Crear Bestretes**.

## Una bestreta

![Una bestreta](img/20-bestretes/03-nomina.png)

- **Document**: any, mes, persona i data d'**Emissió**.
- **Pagament**: **Pagada** (i la data) i el **Compte bancari** des d'on es paga. Si el net es paga en diverses
  vegades, **Afegeix un pagament parcial** per a cadascuna, amb la data i l'import: sumen fins al **net** (no
  fins a la despesa total), **Pagada** i la data es posen soles quan arriben al net, i no el poden superar. A
  Tresoreria, cada pagament és un moviment «Nòmina pagada (parcial)» que es valida pel seu compte, i el que
  falta surt com a «Nòmina esperada (pendent)» a la data del net.
- **Detall**: el **Salari base**, l'**IRPF a càrrec de la treballadora**, els **Altres a càrrec de la
  treballadora** (contingències, atur…), el **Salari net a percebre**, la **SS a càrrec de la cooperativa** i
  la **Despesa total**. Cada import (llevat del salari base) té la seva data de pagament, que és la que fa
  servir la tresoreria: el net, quan es paga la nòmina; l'IRPF, quan es liquida a Hisenda; la Seguretat
  Social, el mes següent…

Els imports es poden ajustar a mà; després, **Guardar**.

## Com es calcula

A partir del salari base del període de jornada:

- **IRPF** = salari base × % IRPF.
- **Altres** = salari base × % altres.
- **Salari net** = salari base − IRPF − altres.
- **SS a càrrec de la cooperativa** = quota fixa, o salari base × % quota.
- **Despesa total** = salari base + SS a càrrec de la cooperativa.

## Preguntes freqüents

**El salari surt en vermell amb «a la nòmina».** La bestreta desada no coincideix amb el salari que toca segons
la jornada (s'ha canviat la jornada després de crear-la, o s'ha retocat a mà). Reviseu-la o esborreu-la i
torneu-la a crear.

**Una persona de 14 pagues no té fila de paga extra.** Cap dels seus períodes de l'any és de 14 pagues, o no
hi tenia jornada els mesos que merita aquella paga. El període es canvia a **Persones**.

**Falten mesos «Sense nòmina».** Feu **Crea** a cada mes, o creeu-les totes des de **Persones**.

## Vegeu també

- [15. Persones i jornades laborals](15-persones-jornades.md)
- [07. Subvencions i justificacions](07-subvencions-justificacions.md) (justificar amb bestretes)
- [22. Tresoreria](22-tresoreria.md)
