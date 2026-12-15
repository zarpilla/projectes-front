---
title: "Configuració general de l'entitat"
description: "Les dades de l'entitat i els valors per defecte de factures, pressupostos, comandes i tresoreria."
product: esstrapis
manual: usuari
module: administracio
order: 34
roles: [admin]
routes: ["/administracio/configuracio"]
lang: ca
updated: 2026-11-11
---
# 34. Configuració general de l'entitat

> Permís necessari: `admin`

**Administració › Configuració general** guarda les dades de l'entitat i els valors per defecte de factures,
pressupostos, comandes i tresoreria. L'índex de l'esquerra (**En aquesta pàgina**) porta a cada bloc. Al final,
**Guardar** a la barra de baix.

![Les dades de l'entitat](img/34-configuracio-general/01-entitat.png)

## Els blocs

**Entitat** — surten a la capçalera de factures, pressupostos i comandes: **Nom** *, **NIF**, **Telèfon**,
**Correu electrònic**, l'adreça, el **CCC** (codi de compte de cotització a la Seguretat Social), el **Calendari de
l'entitat (iCal)** (s'importa com a dedicació de totes les persones) i l'**Adreça de l'aplicació** (la que surt als
enllaços dels correus que envia l'aplicació).

**Logo** — surt a les factures, pressupostos i comandes impreses. Millor en PNG o JPG, amb fons transparent o
blanc. S'arrossega a la zona o es tria; **Treu el logo** el treu. Si el fitxer s'ha perdut, la pàgina ho avisa.

**Comptes bancaris** — el compte que es proposa per a cada tipus de moviment: **Compte per defecte**, **Nòmines**,
**Seguretat Social**, **IRPF** i **IVA**. Els comptes es creen a **Taules auxiliars › Comptes bancaris**
(**Gestiona els comptes**).

![Comptes bancaris i facturació](img/34-configuracio-general/02-comptes.png)

**Facturació** — el correu amb què s'envien les factures a les clientes: **Correu des del qual s'envien**,
**Assumpte del correu** i **Plantilla del correu** (el text que acompanya el PDF). Les sèries es gestionen a part
(**Gestiona les sèries**).

**Factura electrònica (FACe)** — el mode (**No**, **Test**, **Real**), el **Format de factura** (**UBL** o
**FacturaE**), les adreces del servei de test i real i el **Certificat de FACe** (pujar-lo, substituir-lo i
descarregar-ne la part pública, `.cer`, per al portal d'integradors de FACe). Vegeu
[18. Verifactu i FACe](18-verifactu-face.md) i [41. Posar en marxa FACe pas a pas](41-face-pas-a-pas.md).

**Textos de peu** — el text del peu de les factures, dels pressupostos i de les comandes (per exemple, el compte
bancari o la validesa d'un pressupost). El de les comandes s'imprimeix al peu de cada albarà.

![Textos de peu](img/34-configuracio-general/03-peus.png)

**Formulari de contacte** — per a les entitats amb logística: el correu que rep els missatges, el text del
formulari i el missatge d'agraïment.

**Projectes** — què es mostra als projectes i com es compta l'IVA:

- **Despesa indirecta als projectes**: el camp **Despeses indirectes (%)** a les dades de cada projecte. El
  **Resum** del projecte calcula aquest percentatge sobre les despeses totals, el mostra en una fila pròpia i el
  suma a les despeses; és orientatiu i no canvia el resultat ni els informes (vegeu
  [04](04-crear-editar-projecte.md)). Desactivada per defecte.
- **Lligar el pressupost amb les factures**: a les línies del pressupost d'execució, les columnes **Fact.**,
  **Doc** (la factura que paga cada línia) i **Compte** (el compte bancari previst).
- **Cost/hora a la planificació**: el cost per hora de la persona a la finestra **Planificació** del Gantt.
- **Gantt sense les línies d'ingrés**: la pestanya **Planificació** s'obre amb **Línies d'ingrés** desmarcat.
- **% IVA deduïble**: la prorrata general. Cada any en pot tenir una de pròpia a **Taules auxiliars › Anys**, i
  és la que es fa servir per saldar l'IVA i a la tresoreria d'aquell any (vegeu [21. IVA i IRPF](21-iva.md)).
- **Facturació dels projectes nous**: **Per projecte** (el pressupost per fases, com sempre) o **Per hores**
  (l'ingrés previst són les hores previstes × el preu/hora del projecte, i el resum mostra el que queda per
  facturar). És el valor amb què surten els projectes nous; cada projecte el pot canviar a la seva pestanya
  **Dades**. No canvia els projectes que ja existeixen. Vegeu
  [05. Fases i pressupost del projecte](05-fases-pressupost.md#projectes-facturats-per-hores).

![El bloc Projectes](img/34-configuracio-general/04-projectes.png)

**Persones i dietes** — els valors que es proposen en crear un període de jornada a **Persones** (a cada període
es poden canviar), per a **Treballadora autònoma** i per a **Règim general**: **Quota fixa (€)**, **Quota (%)**, **%
IRPF** i **% Altres** (vegeu [20. Bestretes](20-bestretes.md#com-es-calcula)). A sota, les tarifes de les dietes per
quilòmetre: **Dieta: import per km** i **Dieta: part sense IRPF per km**.

A **Jornada completa**, les **Hores d'una jornada completa** (el 100 % d'un dia; 8 h si no es canvia), que agafen
els períodes de jornada nous de Persones. Les hores de conveni de **Taules auxiliars › Anys** són les d'aquesta
jornada: una persona amb una jornada completa d'unes altres hores en té la part proporcional (amb 8 h per defecte i
1.760 h a l'any, una jornada de 7 h en té 1.540). Amb **Jornades diferents segons la persona**, a cada període es tria
la jornada d'entre les de **Taules auxiliars › Hores de jornada laboral**.

A **Pagues**: **12 pagues** (com fins ara, les extres prorratejades a les bestretes), **14 pagues** o **Segons la
persona** (es tria a cada període de jornada de Persones). Amb 14, el salari base del període és cada una de les 14
pagues: les 12 bestretes mensuals no canvien i s'hi afegeixen dues pagues extres, als mesos que es triïn (**juny** i
**desembre** si no es canvien; han de ser dos mesos diferents), cadascuna meritada els mesos des de l'altra (vegeu
[20](20-bestretes.md#pagues-extres-14-pagues)).
Els períodes nous de Persones agafen 14 pagues només amb **14 pagues**; els ja creats es queden amb 12 fins que es
canviïn.

![Les quotes i les dietes](img/34-configuracio-general/05-persones-dietes.png)

**Logística** — només per a les entitats amb el mòdul de comandes: el **Descompte multientrega (%)** (quan una sòcia
té més d'una comanda per al mateix punt d'entrega i dia) i l'**Hora límit per a l'endemà**. Les tarifes de les rutes
són a **Taules auxiliars › Tarifes de ruta** (vegeu [35](35-taules-auxiliars.md)).

**Opcions**:

- **Omple dades a partir de PDF o foto**: mostra aquest botó a les factures i despeses rebudes. El PDF o la foto
  s'envia a un servei extern per llegir-ne les dades: cal activar-ho només si s'hi confia.
- **Mostra les tasques al Gantt dels projectes**: a la pestanya **Planificació**, les tasques amb data surten al
  final del Gantt.
- **Avisos de tasques per correu**: cada matí, un correu a cada persona amb les seves tasques vençudes i les
  noves.

![Les opcions](img/34-configuracio-general/06-opcions.png)

## Què no és aquí

El certificat de Verifactu (l'AEAT) es puja a **Administració › Verifactu i FACe**, pestanya **Configuració** (vegeu
[18. Verifactu i FACe](18-verifactu-face.md)).

## Vegeu també

- [35. Taules auxiliars](35-taules-auxiliars.md)
- [17. Factures emeses](17-factures-emeses.md)
- [18. Verifactu i FACe](18-verifactu-face.md)
- [10. Tasques](10-tasques.md)
