---
title: "Saldo d'hores i hores anuals"
description: "Les hores fetes de cada persona comparades amb la seva jornada i amb el màxim anual del conveni."
product: esstrapis
manual: usuari
module: hores
order: 16
roles: [projects, hours]
routes: ["/dedicacio-saldo", "/resum-hores"]
lang: ca
updated: 2026-12-09
---
# 16. Saldo d'hores i hores anuals

> Permís necessari: `projects` (també `hours`, amb les dades pròpies)

Dos informes comparen les hores que fa cada persona amb les que li toquen:

- **Saldo d'hores**: dia a dia, les hores imputades respecte a la jornada, i el **saldo acumulat** de l'any
  (quantes hores de més o de menys porta).
- **Hores anuals**: el balanç de l'any amb el **màxim d'hores del conveni**, tenint en compte els festius, les
  vacances i els dies de lliure elecció.

Tots dos són a **Informes**. Una persona amb només el permís **Hores** també els veu, però només amb les
seves hores: el filtre **Persona** surt fixat en ella.

## Abans de començar

- La persona ha de tenir la **jornada laboral** definida per a tot l'any (vegeu
  [15. Persones i jornades laborals](15-persones-jornades.md)). Si no, **Hores anuals** ho avisa.
- Les vacances, els dies de lliure elecció, els permisos, les baixes i els festius de cada persona (festiu local)
  s'apunten a **Hores › Absència** (vegeu [13](13-imputar-hores.md#6-festius-i-vacances)); els festius de tothom,
  a **Taules auxiliars › Calendari › Festius de totes**.
- Les **hores de conveni** de cada any són a **Administració › Taules auxiliars › Anys** (**Hores de treball**).
  El màxim de dies de cada tipus és general (**Taules auxiliars › Tipus de festiu** i **Tipus d'absència**), i es pot
  personalitzar per a una persona i un any a **Taules auxiliars › Festius d'usuari**.

## Saldo d'hores

Triar la **Persona** i l'**Any**.

![El saldo d'hores d'una persona](img/16-saldo-hores/01-saldo.png)

- **Saldo a** (avui): les hores fetes de més (en verd) o de menys (en vermell) respecte a la jornada.
- **Hores treballades**: les registrades a **Hores dedicades**.
- **Hores teòriques**: les de la jornada, i quants dies de jornada hi ha.
- **Festius i absències**: els festius, vacances i altres absències entre setmana.
- **Saldo acumulat**: el gràfic del saldo a final de cada mes.

Si el saldo inclou **hores sense projecte**, un avís diu quantes són i de quins dies. Compten en el saldo però
no surten a **Informes › Dedicació**, que va per projectes. Convé revisar-les a **Hores dedicades**: poden ser
hores repetides o a les quals falta el projecte.

**Per mes**: una fila per mes amb els dies de jornada, les hores teòriques i treballades, la diferència del
mes, el saldo acumulat i els festius i absències. Clicant un mes es veu **dia a dia** a sota (**Mostra caps
de setmana** hi afegeix els dissabtes i diumenges).

![El saldo per mes](img/16-saldo-hores/02-saldo-mesos.png)

![El detall dia a dia d'un mes](img/16-saldo-hores/03-saldo-dies.png)

## Hores anuals

Triar la **Persona** i l'**Any**.

![Les hores anuals d'una persona](img/16-saldo-hores/04-anual.png)

- **Saldo anual**: hores laborables − màxim del conveni (també en dies).
- **Hores laborables**: les hores de jornada de l'any un cop descomptats els festius i les vacances que
  pertoquen (vegeu el càlcul).
- **Màxim del conveni**: les hores anuals del conveni, proporcionals a la jornada de la persona.
- **Jornada**: les hores per dia i el percentatge d'una jornada completa.

**Festius i absències**: per a cada tipus, els dies gastats sobre el màxim (amb una barra), les
hores, els **gastats a avui** (només l'any en curs) i l'**Estat**: **Complet**, **Queden N dies** o un avís en
vermell si se n'han gastat més dels disponibles. El llapis vol dir que el màxim d'aquesta persona és
personalitzat.

**Calendari de l'any**: tot l'any d'un cop d'ull, un mes per fila i els dies alineats per dia de la
setmana. Cada festiu o absència registrat a **Hores dedicades** té el color del seu tipus (els festius en
tons càlids, les absències en tons freds) i la llegenda en diu els dies; en rosa, els dies sense jornada
(caps de setmana o els dies a 0 de la distribució setmanal); ratllats, els dies sense jornada definida a
**Persones**. El número petit de cada dia són les hores registrades; passant-hi per sobre es veu el detall.
A dalt, les **hores treballades** fins avui (tot l'any si ja ha acabat), les **hores de jornada** del mateix
període i la **diferència**.

![Com es calcula i el calendari de l'any](img/16-saldo-hores/05-anual-calcul.png)

## Com es calcula

**Saldo d'hores** (de cada dia): hores treballades − hores teòriques (les de la jornada, zero els caps de
setmana, festius i absències). El saldo acumulat en suma tots els dies de l'any fins al dia.

**Hores anuals** (el bloc **Com es calcula** ho mostra amb les xifres de la persona):

1. **Dies feiners amb jornada** de l'any, en dies i hores.
2. Se'n resten els festius, vacances i dies de lliure elecció **que falten per gastar** (màxim − gastats):
   s'entén que es faran abans d'acabar l'any.
3. El resultat són les **Laborables**.
4. **Saldo anual** = laborables − **màxim del conveni**. Si és positiu, la persona té més hores de jornada
   que les del conveni.
5. A sota, les **Hores treballades (registrades)**, com a referència.

Hores anuals no mira les hores fetes dia a dia: per a això és el **Saldo d'hores**.

## Preguntes freqüents

**Hores anuals diu que cal definir la jornada.** La persona no té jornada per a tot l'any a **Persones**.

**El saldo d'hores surt molt negatiu a principi d'any.** Pot ser que falti apuntar festius o vacances: els
dies sense hores ni festiu compten com a jornada no feta.

## Vegeu també

- [13. Imputar hores dedicades](13-imputar-hores.md)
- [14. Registre de jornada](14-registre-jornada.md)
- [15. Persones i jornades laborals](15-persones-jornades.md)
