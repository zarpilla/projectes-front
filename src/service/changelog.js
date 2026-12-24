// What changed in the app, newest first (shown at "Registre de canvis" and,
// the latest entry, on the profile). `text` is a string or a list of strings and
// { to, label } links. `modules` says which parts of the app it touches, the
// main one first (one of CHANGELOG_MODULES, which follow the side menu).
// `type`: "Novetats" when you can now do something you couldn't before (a new
// screen, report, document, field to fill in or action); "Millores" when
// something you already did works better (faster, more filters or columns, an
// export, clearer, redesigned) and for technical changes nobody sees;
// "Correccions" when it didn't work as it should.
// "2026.10.20" → "20/10/2026", as the Registre de canvis and the profile show it
// (the profile printed "2026/10/20", issues/112)
export const changelogDate = date => {
  const [y, m, d] = String(date).split('.')
  return d ? `${d}/${m}/${y}` : date
}

export const CHANGELOG_MODULES = [
  "Projectes", "Hores", "Diners", "Subvencions", "Informes", "Logística",
  "Integracions", "Administració", "Plataforma"
]

// Which permissions see each module's entries in Novetats: a member or a driver
// doesn't read about invoices, an hours-only worker doesn't read about routes.
// An entry shows when any of its modules is hers; Plataforma is for everyone
// and `admin` sees all.
const WORK = ['projects', 'hours']
const LOGISTICS = ['orders', 'orders_admin', 'orders_delivery']
export const CHANGELOG_MODULE_PERMISSIONS = {
  Projectes: WORK,
  Hores: WORK,
  Diners: WORK,
  Subvencions: WORK,
  Informes: WORK,
  Integracions: WORK,
  Logística: LOGISTICS,
  Administració: [],
  Plataforma: null
}

/** Whether a changelog item concerns a user with these permissions; unknown permissions (null) see all. */
export const changelogItemVisible = (item, permissions) => {
  if (!permissions || permissions.includes('admin')) return true
  return (item.modules || []).some(m => {
    const needed = CHANGELOG_MODULE_PERMISSIONS[m]
    return needed === null || needed === undefined || needed.some(p => permissions.includes(p))
  })
}

/** The changelog with only the items for these permissions, dropping the days left empty. */
export const visibleChangelog = (permissions, changelog = CHANGELOG) =>
  changelog
    .map(e => ({ ...e, items: e.items.filter(i => changelogItemVisible(i, permissions)) }))
    .filter(e => e.items.length)

export const CHANGELOG = [
{
  date: "2026.12.24",
  items: [
    {
      type: "Millores",
      modules: ["Projectes", "Diners"],
      text: ["A les línies del pressupost, tant al projecte com dins d'una factura, un clic a l'etiqueta del document (per exemple, «F 2026-008») l'obre en una pestanya nova. Al projecte, el document assignat es canvia amb el llapis del costat."]
    }
  ]
},
{
  date: "2026.12.22",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["L'", { to: "/estadistiques-comandes", label: "Informe de comandes" }, " té un filtre «Sòcia» amb cerca, que es combina amb l'any i el mes. Les sòcies també el tenen al menú, amb les seves comandes només."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Els ", { to: "/clientes", label: "Punts d'entrega" }, " poden tenir un punt alternatiu: qui recull les caixes quan el punt està tancat (una veïna, per exemple), amb l'adreça, l'horari i un telèfon. Ha de ser molt a prop de l'adreça principal. El bloc s'obre sol quan el sector és «Particular»; als altres punts, amb «Afegeix un punt alternatiu». A l'albarà surt en petit sota l'adreça, amb una bandera, i a NOTES amb l'horari i el telèfon; d'un particular, a NOTES hi surt sempre el seu telèfon. L'exportació per al planificador de rutes té la columna «ADREÇA 2» amb l'adreça del punt alternatiu. Les sòcies també poden canviar les notes i els detalls per a les repartidores dels punts compartits."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A «Fitxa l'entrada» d'", { to: "/hores", label: "Hores" }, ", mentre corre, ara també es pot triar el Tipus dedicació, la Funció i la Tasca del projecte, com amb el Comptador d'abans: ja no cal posar-les després editant les hores."]
    }
  ]
},
{
  date: "2026.12.21",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Les factures rebudes i les despeses tenen «Pagat per»: si una persona de la cooperativa n'ha pagat una amb els seus diners, tria-la i la factura queda pagada, pendent de retornar-li. La nova pestanya ", { to: "/tresoreria?pestanya=reemborsaments", label: "Reemborsaments" }, " de Tresoreria mostra el que es deu a cada persona (les dietes pendents també), amb filtres de persona, estat i dates i descàrrega a Excel. Marca els documents d'una persona per reemborsar-los en una data i un compte, o «Dins de la nòmina». A Tresoreria aquests documents ja no surten un per un: hi surt «Reemborsament a <persona>», l'últim dia del mes en què va pagar mentre és pendent, i el dia del reemborsament un cop pagat (amb la nòmina, dins la línia de les nòmines). Validar aquesta línia a Tresoreria, o conciliar-la amb la transferència del banc a Conciliació, també marca els documents com a reemborsats."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Al menú, un número vermell al costat de ", { to: "/incidencies", label: "Incidències" }, " diu quantes incidències tens per mirar: les que estan «Oberta» (l'oficina, totes; tu, les de les teves comandes o que has creat) i les que tenen una novetat que encara no has obert, com una resposta o un canvi d'estat. Baixa quan passen a «En procés» o es tanquen, i quan obres la novetat. S'actualitza sol cada minut, sense recarregar la pàgina. A la llista, les que tenen novetats surten marcades amb un punt vermell, i el botó «Amb novetats» les mostra totes. L'oficina ja no rep cap correu quan es crea una incidència: ho veu aquí. També surt el número a «Poblacions i rutes» quan l'oficina respon o decideix una consulta de nou punt d'entrega teva, i a «Factures» quan se t'emet una factura nova (mai per l'esborrany)."]
    },
    {
      type: "Novetats",
      modules: ["Diners", "Projectes"],
      text: ["A la ", { to: "/safata-factures", label: "Safata de factures" }, " cada factura es pot assignar a una persona («Assignada a»): li surt un número vermell a «Despeses» i un punt a la fila fins que l'obre o la revisa. «Només les assignades a mi» deixa a la llista les teves. A ", { to: "/tasques", label: "Tasques" }, ", la targeta que t'han assignat o on hi ha un comentari nou porta un punt vermell fins que l'obres."]
    },
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["Hores dedicades i Registre jornades són ara una sola entrada del menú, ", { to: "/hores", label: "Hores" }, ", amb quatre vistes: Mes, Setmana, Dia i Registre. S'obre la vista que vas fer servir l'última vegada. A ", { to: "/hores/setmana", label: "Setmana" }, " i Dia el temps es veu com a franges en un horari: arrossega en un espai buit per crear-ne una, arrossega-la per moure-la d'hora o de dia, o estira-la per canviar-ne l'entrada o la sortida. Cada franja amb projecte compta com a hores dedicades; les hores apuntades sense hora es poden arrossegar a l'horari. Al Mes, arrossega unes hores a un altre dia per moure-les (amb Alt, per copiar-les), o des de la vora dreta per repetir-les els dies laborables fins allà. «Comptador» i «Fitxa l'entrada» són ara un sol botó, a dalt de les quatre vistes: fitxa la teva entrada i, si tries un projecte mentre corre, en fitxar la sortida aquell temps compta com a hores dedicades. Clicant unes hores, a qualsevol vista, s'obre el mateix panell al costat (amb el Tipus dedicació), i ara s'hi pot canviar el projecte d'unes hores ja desades."]
    },
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["A ", { to: "/hores/setmana", label: "Hores" }, ", amb l'interruptor «Calendari», els esdeveniments del teu calendari (Google o iCal) que encara no tenen hores surten al costat de les hores, a Mes, Setmana i Dia. Hi fas clic i «Afegeix registre» les apunta en aquell moment, a l'hora de l'esdeveniment i amb el projecte que diu el títol (el primer mot o el codi entre claudàtors, com a «Importa .ics»); si no en diu cap, el tries abans d'afegir-lo."]
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["A ", { to: "/hores", label: "Hores" }, " hi ha un sol botó, «Festiu/Absència», per a tots els dies que cada persona s'apunta: vacances, lliure elecció, permisos, baixes i també el seu festiu local. Els festius de tothom (estatals, autonòmics i de l'organització) s'afegeixen, canvien o esborren a ", { to: "/administracio/festius", label: "Taules auxiliars › Festius de totes" }, "; al calendari d'hores es veuen en només lectura."]
    },
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["La primera vegada que entres a ", { to: "/hores", label: "Hores" }, ", una guia curta t'ensenya les quatre vistes (Mes, Setmana, Dia i Registre), el botó per fitxar i «Afegeix hores». La pots tornar a veure quan vulguis amb el botó ? del costat de les vistes."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["La facturació automàtica mensual es fa ara a les 16:00 (abans, a les 14:10) del penúltim dia laborable del mes, perquè hi entrin les comandes del migdia."]
    }
  ]
},
{
  date: "2026.12.16",
  items: [
    {
      type: "Correccions",
      modules: ["Logística", "Projectes"],
      text: ["El calendari per triar una data quan edites una fila d'una llista (", { to: "/comandes", label: "Comandes" }, ", les recollides agrupades -R i les dates dels projectes) ja no queda tallat a les últimes files: si no hi cap a sota, s'obre cap amunt."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A ", { to: "/clientes", label: "Punts d'entrega" }, " › «Impuls comercialització», si el punt té una ruta principal (a la seva fitxa, «Rutes del punt»), el dia principal és el d'aquesta ruta, encara que s'hi hagi anat més altres dies, tant a la vista reduïda com a la completa i a la descàrrega."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: ["Al menú, els grups «Informes» i «Altres» recorden si els has plegat o desplegat (de primer, desplegats). Un punt vermell a «Registre de canvis» avisa que hi ha canvis nous que et toquen, i marxa quan obres les ", { to: "/novetats", label: "Novetats" }, ". «Registre de canvis» surt ara al menú de tothom (cadascú hi veu els canvis que li toquen). Si el grup està plegat, el punt surt al costat del seu nom."]
    }
  ]
},
{
  date: "2026.12.15",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Factures per correu: cada entitat té una adreça del tipus factures+entitat@esstrapis.org. Les factures i els tiquets de despeses (PDF o foto) que s'hi envien arriben a la ", { to: "/safata-factures", label: "Safata de factures" }, " (botó «Safata» de Despeses), ja llegits. «Revisa» obre la factura o la despesa omplerta i amb el fitxer adjunt. Al text del correu, «projecte: 2026-001» proposa el projecte i «tipus: despesa» diu que és una despesa. Hi poden enviar les persones usuàries i els remitents de «Qui pot enviar»."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "A les factures i despeses rebudes noves, el PDF o la foto llegits amb «Omple dades a partir de PDF o foto» s'afegeixen sols als Adjunts en aplicar les dades (es pot desmarcar)."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A les factures i despeses rebudes, «Omple dades a partir de PDF o foto» també llegeix fotos fetes amb el mòbil (JPG o PNG) i PDFs escanejats, i ara troba millor la proveïdora, el NIF, la data i els totals quan no es veuen bé."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Un número vermell al costat de «Poblacions i rutes» i de la pestanya ", { to: "/consulta-punt-entrega", label: "Consulta i autorització nou punt d'entrega" }, " compta les consultes de punt d'entrega que encara cal aprovar o rebutjar. No marxa fins que cada consulta s'ha decidit."]
    },
    {
      type: "Novetats",
      modules: ["Diners", "Hores"],
      text: ["Retribució flexible: a ", { to: "/jornada", label: "Persones" }, " cada període de jornada pot ser de retribució ordinària (com fins ara) o flexible, amb l'import mensual de retribució flexible i el % exempt d'IRPF. No canvia el salari brut ni la Seguretat Social, només l'IRPF. A ", { to: "/bestretes", label: "Bestretes" }, " surt la «Base de retribució flexible», que es pot canviar, i l'IRPF que en resulta, que també es pot ajustar a mà."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["A ", { to: "/clientes", label: "Punts d'entrega" }, ", nova pestanya «Impuls comercialització»: els punts on s'ha lliurat les últimes setmanes, amb el dia de repartiment, la comarca, la zona, la recurrència (setmanal, quinzenal o ocasional) i les sòcies que hi han lliurat, en vista reduïda o completa i per descarregar. La coordinació hi dona accés a cada sòcia i li tria els filtres (dies, sectors, recurrència i comarques); les setmanes i els llindars de recurrència es canvien a ", { to: "/administracio/impuls-comercialitzacio", label: "Taules auxiliars › Impuls de la comercialització" }, ". La pestanya de sempre es diu «Els teus punts» (sòcies) o «Tots els punts» (coordinació)."]
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["A ", { to: "/resum-hores", label: "Hores anuals" }, ", la targeta «Saldo anual» ara diu si l'any queda dins del conveni: «Marge de jornada anual» en verd (hores per sota del màxim del conveni) o «Excés de jornada anual» en vermell (hores de jornada a compensar). El càlcul és el mateix."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Al pressupost d'un projecte, una línia d'ingrés o de despesa nova afegida després d'esborrar-ne una ja es veu de seguida, sense haver de desar. I amb més de 10 línies, els botons d'esborrar, dividir i assignar de la segona pàgina actuen sobre la línia correcta."
    },
    {
      type: "Novetats",
      modules: ["Informes", "Hores"],
      text: ["Calendari de l'any a ", { to: "/resum-hores", label: "Hores anuals" }, ": tot l'any d'una persona d'un cop d'ull, amb els festius i les absències d'Hores dedicades acolorits per tipus, les hores registrades de cada dia i les hores treballades davant de les de jornada. Substitueix la taula «Dies de vacances i lliure elecció»."]
    }
  ]
},
{
  date: "2026.12.09",
  items: [
    {
      type: "Novetats",
      modules: ["Logística", "Diners"],
      text: ["Venciment de les factures de comandes: a ", { to: "/administracio/configuracio", label: "Configuració general" }, " › Logística, «Dies de venciment» (15 si no es canvia). Els esborranys de «Facturar» i de la facturació automàtica ja porten el venciment i la previsió de cobrament a aquests dies de la data de la factura."]
    },
    {
      type: "Novetats",
      modules: ["Diners", "Hores", "Administració"],
      text: ["14 pagues: a ", { to: "/administracio/configuracio", label: "Configuració general" }, " › Pagues es pot triar 12 pagues, 14 pagues o segons la persona, i els mesos de les dues pagues extres (juny i desembre si no es canvien). Amb 14, cada període de jornada de ", { to: "/jornada", label: "Persones" }, " té les seves pagues, el cost per hora compta les 14, i ", { to: "/bestretes", label: "Bestretes" }, " crea les pagues extres a més de les 12 bestretes mensuals."]
    },
    {
      type: "Novetats",
      modules: ["Hores", "Administració"],
      text: ["Les hores d'una jornada completa ja no són sempre 8: es configuren a ", { to: "/administracio/configuracio", label: "Configuració general" }, " › Jornada completa, o per persona amb «Jornades diferents segons la persona». Les hores de conveni i la dedicació parcial en surten en proporció."]
    },
    {
      type: "Novetats",
      modules: ["Hores", "Administració"],
      text: ["A ", { to: "/dedicacio", label: "Hores dedicades" }, " hi ha un botó «Absència» al costat de «Festiu»: cada un ofereix només els seus tipus (festius estatals, autonòmics, locals… o vacances, lliure elecció, permisos, baixes). Els tipus d'absència es gestionen a ", { to: "/administracio/tipus-absencia", label: "Taules auxiliars › Tipus d'absència" }, ". A Hores anuals i Saldo d'hores es descompten igual que abans."]
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "Hores dedicades" }, ", el filtre «Tipus» mostra o amaga els festius, les absències i les hores de projectes, per exemple per veure d'un cop d'ull les vacances de tothom. Els totals no canvien, i la tria es recorda."]
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["En apuntar hores a ", { to: "/dedicacio", label: "Hores dedicades" }, ", la llista «Tasca» ja no mostra les tasques acabades: no cal arxivar-les perquè deixin de sortir. Si edites unes hores apuntades a una tasca acabada, la tasca hi continua sortint."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: ["A ", { to: "/tasques", label: "Tasques" }, " › Llista, ordenant per «Data límit», les tasques del mateix dia es poden posar en l'ordre en què es faran: arrossega-les per la maneta del costat del nom (o fes servir les fletxes amunt i avall). L'ordre es desa i el veu tothom."]
    },
    {
      type: "Correccions",
      modules: ["Subvencions"],
      text: ["A ", { to: "/justificacions", label: "Justificacions" }, ", l'«Any» de les files per afegir nòmines i factures ofereix també els cinc anys següents: ja es poden afegir les nòmines de 2027."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "En duplicar una fase del pressupost original d'un projecte, es pregunta si les dates de previsió de facturació i de pagament de les línies de la còpia han de ser un any més tard (12/07/2026 → 12/07/2027; el 29 de febrer passa a 28) o les mateixes. El pressupost d'execució duplica com abans."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, ", l'IRPF de les factures i despeses surt en una sola línia per cada declaració trimestral (model 111), com el de les nòmines. Clicant el concepte s'obre aquell trimestre a ", { to: "/irpf", label: "IRPF" }, ", on hi ha el detall de cada document. Els totals no canvien."]
    },
    {
      type: "Novetats",
      modules: ["Informes", "Diners"],
      text: ["Nou informe ", { to: "/aportacions-capital", label: "Aportacions de capital" }, ": el total del capital aportat per les sòcies, tal com s'ha informat a la fitxa de cada contacte, i per persona els seus moviments (data i import), desplegant-ne la fila. Amb «Fins a» es veu el capital a una data."]
    }
  ]
},
{
  date: "2026.12.04",
  items: [
    {
      type: "Novetats",
      modules: ["Hores", "Informes", "Diners"],
      text: ["Amb el permís d'Hores ara també pots veure ", { to: "/panell-dedicacio-real", label: "% Dedicació real" }, ", ", { to: "/panell-previsio-dedicacio", label: "Previsió dedicació" }, ", ", { to: "/dedicacio-saldo", label: "Saldo hores" }, " i ", { to: "/resum-hores", label: "Hores anuals" }, ", sempre amb les teves dades: el filtre «Persona» queda fixat en tu. A ", { to: "/factures-rebudes", label: "Despeses" }, " pots crear i consultar les teves dietes; el pagament i l'assignació a les línies del projecte els fa l'oficina."]
    }
  ]
},
{
  date: "2026.12.01",
  items: [
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["A ", { to: "/previsio?vista=periodificacions", label: "Resum periodificacions" }, ", els imports que vénen de l'exercici anterior i els que se'n van al següent surten en columnes separades i no es resten entre ells."]
    }
  ]
},
{
  date: "2026.11.30",
  items: [
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["El ", { to: "/registre-jornades", label: "Registre jornades" }, " avisa dels trams acabats sense projecte, perquè no compten a Hores dedicades (només si en el període hi ha trams amb projecte)."]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: [{ to: "/dedicacio-saldo", label: "Saldo d'hores" }, " avisa de les hores sense projecte que inclou el saldo i de quins dies són: no surten a Informes › Dedicació i poden ser repetides."]
    },
    {
      type: "Novetats",
      modules: ["Informes"],
      text: ["Nou ", { to: "/informe-economic", label: "Informe econòmic" }, " (Beta): com Previsió econòmica, amb tots els anys, per previsió o execució, i amb el cost de les hores dels projectes o el cost real de les nòmines. Té «Resum global», «Resum per projectes» i «Gràfiques»."]
    },
    {
      type: "Novetats",
      modules: ["Informes"],
      text: ["A ", { to: "/previsio", label: "Previsió econòmica" }, ", pestanya «Resum periodificacions»: els ingressos i les despeses periodificats de cada any, per projecte, estat, tipus o àmbit. A «Resum per projectes», en agrupar per «Estat», cada projecte surt al seu estat; ja no hi ha el grup «Periodificats»."]
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "A la «Planificació» d'un projecte, sota el diagrama, una taula amb les hores i el cost de la dedicació per persona i any, original o prevista, amb els canvis encara no desats."
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: ["A ", { to: "/jornada", label: "Persones" }, ", la columna «Cost/hora» de la jornada, al costat de «Bestretes»."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: ["A ", { to: "/tasques", label: "Tasques" }, ", el desplegable «Projecte» d'una tasca només ofereix els projectes actius (els que admeten hores)."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/bestretes", label: "Bestretes" }, ", en marcar una bestreta com a pagada o canviar la data de «Pagament», la data del salari net passa a ser aquesta, i és la que surt a Tresoreria. «Paga» fa servir la data del salari net."]
    }
  ]
},
{
  date: "2026.11.25",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: ["Al tauler de ", { to: "/tasques", label: "Tasques" }, " amb «Columnes per» › «Tema», les tasques acabades (les del darrer estat) ja no hi surten: es queden al darrer estat del tauler per estat fins que s'arxiven."]
    }
  ]
},
{
  date: "2026.11.24",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: ["Temes de tasca: a més de l'estat, les ", { to: "/tasques", label: "Tasques" }, " es poden agrupar per temes (àrees, línies de feina…) que cada entitat crea a ", { to: "/administracio/temes-tasca", label: "Taules auxiliars › Temes de tasca" }, ". Al tauler, «Columnes per» › «Tema» posa una columna per tema i arrossegar una targeta li canvia el tema sense tocar-ne l'estat; a la llista, la columna «Tema», el filtre i «Agrupa per» › «Tema». Els estats continuen sent els mateixos per a totes les tasques."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: ["A Taules auxiliars, «Estats de tasca» i «Regions» tornen a deixar canviar el nom i crear-ne de nous (donaven «Error guardant: Forbidden»)."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Les ", { to: "/bestretes", label: "Bestretes" }, " es poden pagar en diverses vegades, com les factures i les despeses: a «Pagament», «Afegeix un pagament parcial» amb la data i l'import. Sumen fins al net, la bestreta queda «Pagada en part» fins que hi arriben, i a Tresoreria cada pagament és un moviment que es valida pel seu compte."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, ", les caselles d'«Accions» de «Moviments bancaris» ja no es desen a cada clic: marqueu-ne totes les que calgui (queden de color verd clar, o vermell clar si en desmarqueu una de validada) i premeu «Valida accions», al costat d'«Edita dates». Es desen una darrere l'altra, amb un avís «… validat» per a cadascuna, i si sortiu sense validar-les la pantalla us avisa."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, " › «Moviments bancaris», dos filtres nous que es poden combinar: «Assignats» / «Esperats» (amb document o encara previstos sense) i «Validats» / «No validats» (per la casella d'«Accions»). Per exemple, «Assignats» + «No validats» són els moviments que falta comprovar amb el banc."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria?pestanya=conciliacio", label: "Tresoreria › Conciliació" }, ", «Accepta» deixa el moviment pendent de validar: accepteu-ne tots els que calgui i premeu «Valida», al costat de «Puja un extracte». Es concilien un darrere l'altre, amb un avís «… conciliat» per a cadascun."]
    }
  ]
},
{
  date: "2026.11.20",
  items: [
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Quan una sòcia canvia el punt d'entrega d'una comanda des de l'edició ràpida (llapis) de ", { to: "/comandes", label: "Comandes" }, ", la comanda ja agafa el nom, l'adreça i l'horari del punt nou. Abans la llista continuava mostrant el punt anterior."]
    }
  ]
},
{
  date: "2026.11.19",
  items: [
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Quan una fase té més de 10 ingressos o despeses, el botó + per afegir una línia ja surt a totes les pàgines de la taula, i després d'afegir-la es mostra la pàgina on ha quedat."
    }
  ]
},
{
  date: "2026.11.18",
  items: [
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["A ", { to: "/previsio", label: "Previsió econòmica" }, " › «Resum per projectes» també podeu agrupar per «Estat». Els projectes periodificats van en un grup a part, «Periodificats», sigui quin sigui el seu estat, i cada grup es desplega en els seus projectes."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A ", { to: "/factures-proveidor", label: "Factures" }, " de la sòcia també surten els esborranys que prepara «Facturar», marcats «Esborrany», abans que l'oficina els emeti."]
    },
    {
      type: "Correccions",
      modules: ["Diners", "Projectes"],
      text: ["Quan un any té un «% IVA deduïble» propi a Taules auxiliars › Anys, és el que fan servir els projectes i els informes per sumar l'IVA no deduïble (prorrata). Ara ", { to: "/administracio/configuracio", label: "Configuració" }, " avisa si l'any en curs o els següents tenen un % diferent del general i permet posar-hi el general amb un clic. Canviar el % d'un any o el general recalcula els totals dels projectes en uns minuts."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["A ", { to: "/bestretes", label: "Bestretes" }, " hi ha la vista «Plantilla sencera» (o «Totes» al cercador de persones): la suma de les nòmines de tothom per mes (net, IRPF, SS, altres i total) i quantes en queden per pagar. Clicant un mes, o triant-lo a «Mes», surten les nòmines de cada persona d'aquell mes. A «Individual», «Mes» mostra només aquell mes de la persona, i al cercador només surten les persones amb jornada definida aquell any."]
    },
    {
      type: "Novetats",
      modules: ["Informes", "Hores"],
      text: ["A ", { to: "/panell-dedicacio", label: "Dedicació" }, ", la taula «Jornada i conveni per persona» mostra per a cada persona les hores laborables de l'any segons la seva jornada a Persones (menys festius, vacances i lliure elecció), el màxim del conveni i el saldo, al costat de les hores previstes i fetes. Són les mateixes xifres que el «Resum hores» de cada persona."]
    },
    {
      type: "Correccions",
      modules: ["Plataforma"],
      text: "En mode fosc, la llista dels desplegables (com el de l'any a Ingressos i despeses) es veia blanca amb lletra gris clar. Ara tots els desplegables tenen el fons fosc i la lletra clara."
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A ", { to: "/consulta-punt-entrega", label: "Consulta i autorització nou punt d'entrega" }, " l'oficina aprova o rebutja cada consulta, amb un missatge opcional, i la sòcia en rep un correu. D'una consulta aprovada, «Crea el punt d'entrega» obre el punt ja omplert (sòcia, nom, adreça, població i CP, franges de l'horari, notes) i el deixa enllaçat a la consulta. Les consultes decidides es poden arxivar perquè la llista no porti tot l'històric."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Al ", { to: "/simulador-logistic", label: "Simulador" }, " pots triar el punt d'entrega en lloc de la població: surten les rutes del punt (sense les anul·lades, amb les extraordinàries i el seu horari, i la principal la primera i ja triada) i el preu hi aplica tots els descomptes del punt: el descompte de recollida del punt i el multientrega si aquell dia ja hi ha una altra comanda al punt, a més del de volum i el recàrrec fora de temps."]
    },
    {
      type: "Correccions",
      modules: ["Logística", "Plataforma"],
      text: ["Els camps amb errors o que falten tornen a sortir en vermell a tots els formularis. A la fitxa de punt d'entrega (", { to: "/clientes", label: "Punts d'entrega" }, "), en desar, cada camp en vermell diu què hi falta (també el sector i els horaris de contacte), l'avís diu quins camps cal revisar, i el vermell desapareix en corregir-los."]
    }
  ]
},
{
  date: "2026.11.17",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: ["A ", { to: "/projectes", label: "Projectes" }, " es pot filtrar per «Tipus de projecte», entre «Coordina» i «Àmbit»."]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["A ", { to: "/panell-dedicacio-real", label: "% Dedicació real" }, " i ", { to: "/panell-previsio-dedicacio", label: "Previsió dedicació" }, ", en passar per sobre de la columna «Total» surt el detall de tot l'any com el d'un mes: hores per projecte, tipus de projecte, probabilitat o àmbit (segons «Detall per») amb els percentatges, i les hores de jornada de l'any. Clicant-la, el detall queda fixat."]
    }
  ]
},
{
  date: "2026.11.16",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["L'oficina pot canviar les rutes d'un punt d'entrega concret, a la seva fitxa, a «Rutes del punt»: anul·lar-hi una ruta de la població, afegir-hi una ruta extraordinària (amb el seu horari en aquell punt) i marcar-ne una com a principal, que surt la primera i ja triada a la comanda. Les sòcies només poden enviar comandes a un punt per les seves rutes. A ", { to: "/clientes", label: "Punts d'entrega" }, ", l'etiqueta «Rutes especials» i la casella «Amb rutes especials» mostren els punts amb aquestes excepcions."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Les comandes de recollida (-R) ja no tenen mai descompte multientrega, ni en donen a les altres comandes del mateix punt aquell dia: no són una entrega. Amb el descompte de recollida al damunt, algunes -R sortien amb un import negatiu. Les comandes no facturades que el tenien per error l'han perdut; les facturades conserven l'import amb què es van facturar."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A la fitxa i al formulari de comanda i a ", { to: "/comandes", label: "Comandes" }, ", els descomptes surten en l'ordre en què s'apliquen: primer el descompte de volum (en euros) i després els percentatges (multientrega, recollida). El preu ja es calculava així: per exemple, 12,07 € − 2 € = 10,07 €, i amb el 20 % de multientrega, 8,06 €."]
    }
  ]
},
{
  date: "2026.11.12",
  items: [
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A ", { to: "/comandes", label: "Comandes" }, ", l'exportació «Per al planificador de rutes (.csv)» posa el número de comanda davant del nom a la columna «NOM CLIENT» («25770 - Formatgeria La Cleda») i ja no té la columna «ID COMANDA». A l'albarà, el número de comanda és tan gran com la data."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A ", { to: "/comandes", label: "Comandes" }, ", les columnes de «Comandes (.ods)» i «Exporta selecció» tenen noms en català (Nom comercial, Raó social, Ruta, Sòcia, Data prevista d'entrega…) en lloc dels noms tècnics. L'exemple CSV per importar comandes no canvia."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Cada incidència nova té una categoria (Paquet perdut, Retard en l'entrega, Falta albarà, Altres causes…), que es tria en crear-la; la descripció passa a ser opcional. A ", { to: "/incidencies", label: "Incidències" }, " es pot filtrar per categoria i corregir-la, i l'exportació porta la categoria i les respostes («Usuària - data - missatge»). Les persones administradores editen la llista a Taules auxiliars › Logística › Categories d'incidència."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Nova pestanya ", { to: "/consulta-punt-entrega", label: "Consulta i autorització nou punt d'entrega" }, " al costat del Simulador: les sòcies demanen un punt d'entrega on encara no arribem (nom comercial, població, adreça, horari, pes estimat i notes). L'oficina en rep un correu i respon per correu; la llista guarda qui l'ha feta, quan i si ja està resposta."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["A ", { to: "/comandes", label: "Comandes" }, ", les comandes de recollida (-R) es despleguen per veure les comandes que agrupen, amb la recollida i l'entrega previstes de cadascuna, que es poden editar a la mateixa fila. Moure la data o la ruta d'una -R mou la recollida de totes les seves comandes alhora; moure'n una sola la passa a una altra -R. Cap recollida no pot quedar després de l'entrega: si un canvi ho faria, no es desa i un avís diu quines comandes ho impedeixen, amb un enllaç a cadascuna."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Facturació automàtica: amb «Habilitar facturació automàtica» al projecte de logística del trimestre (el que porta el trimestre al nom, com «4T 2026 - Logística», el mateix que proposa Facturar), el penúltim dia laborable del mes a les 14:10 es generen sols els esborranys del mes (totes les comandes amb entrega prevista del mes i les pendents de mesos anteriors), amb data de l'últim dia del mes. L'informe «FACTURACIÓ AUTOMÀTICA» arriba per correu amb el quadrament amb Comandes i les incidències; la sòcia que no pot tenir esborrany en rep un avís. A ", { to: "/comandes-per-facturar", label: "Facturar" }, " es pot previsualitzar un mes i generar-lo a mà, i crear en un clic el projecte del trimestre que falta, amb les dates del trimestre i una fase «Logística»."]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["A ", { to: "/previsio", label: "Previsió econòmica" }, ", al gràfic, cada color diu la seva xifra (per exemple, les nòmines) i, en les despeses, quin percentatge són de les despeses de l'any. A «Resum per projectes», agrupant per tipus de projecte cada tipus es desplega en els seus projectes, i agrupant per àmbit cada àmbit es desplega en els seus tipus de projecte; d'entrada, tot plegat."]
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "A la planificació d'un projecte, en passar el ratolí per sobre d'una fase surt una paperera que esborra totes les dedicacions de la fase de cop, després de confirmar-ho. L'esborrat es desa en guardar el projecte."
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "A les fases d'un projecte, les que plegueu queden plegades la propera vegada que l'obriu (i les que deixeu obertes, obertes). Es recorda en aquest navegador i per a cada persona. Les fases noves, també les d'execució, s'obren desplegades."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, " › «Moviments bancaris», «Pròxims» i «Anteriors» filtren per data i inclouen també els moviments executats; la pestanya «Executats» ja no hi és. La xifra «Endarrerits» de dalt continua obrint els previstos amb la data passada. Les files d'«Avui» i dels saldos ara es llegeixen bé amb el tema fosc."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "A les línies d'ingressos i despeses d'un projecte, en seleccionar una xifra d'una cel·la i arrossegar-la, el navegador la movia a la cel·la del costat. Ara només es poden arrossegar les nanses de les línies i de les fases."
    },
    {
      type: "Novetats",
      modules: ["Administració"],
      text: ["A ", { to: "/administracio/configuracio", label: "Configuració general" }, " › «Factura electrònica (FACe)», el certificat de FACe té el botó «Descarrega la part pública (.cer)»: és el fitxer que demana FACe per donar d'alta l'entitat com a integradora. Al manual, el capítol nou «Posar en marxa FACe pas a pas» explica tot el procés, de l'alta a FACe a la primera factura real."]
    }
  ]
},
{
  date: "2026.11.09",
  items: [
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["A ", { to: "/previsio", label: "Previsió econòmica" }, " › «Resum per projectes», cliqueu el títol d'una columna per ordenar-hi la taula: els projectes, tipus o àmbits de la A a la Z, els imports del més gran al més petit; un segon clic inverteix l'ordre. L'ordre es manté en canviar l'agrupació o l'any."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Les despeses (Dieta, Altres…) de ", { to: "/factures-rebudes", label: "Despeses" }, " tenen «Venciment», com les factures: si no estan pagades, ", { to: "/tresoreria", label: "Tresoreria" }, " les posa en aquesta data (abans, en la d'emissió), i en assignar-ne una a una línia del projecte sense «Previsió pag.», la línia la pren."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["A ", { to: "/irpf", label: "IRPF" }, " hi ha el botó «Salda», com a l'IVA: marqueu les nòmines, factures i despeses que heu declarat (de diversos trimestres si cal), trieu la data del pagament i veureu la suma abans de saldar. El que no marqueu, o el que entreu després, queda pendent i va a la declaració següent; a Tresoreria cada IRPF surt a la data en què s'ha saldat. Res no s'ha donat per saldat automàticament: l'IRPF dels trimestres ja declarats surt pendent fins que el saldeu."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["La pàgina d'", { to: "/iva", label: "IVA" }, " s'assembla a la d'IRPF: trieu l'any i un o més trimestres per veure'n els documents, saldats o pendents, i el resum per trimestre. En saldar, la suma és la dels documents marcats, encara que el filtre en mostri d'altres. L'IVA previst als projectes és a «Previst»."]
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Als projectes facturats «Per hores», la pestanya es diu «Planificació i preu/hora» i hi trobes el «Pressupost per hores» sota el diagrama de Gantt; «Pressupost i fases» mostra les fases com als altres projectes. Cada línia de la planificació pot tenir el seu preu/hora (si el deixes buit, fa servir el de «Dades»), i en clicar una línia del Gantt surt «Preu/hora» per canviar-lo. El resum mostra el «Preu/hora facturat previst»; el «Cost/hora» continua sortint de cada persona."
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["A ", { to: "/panell-dedicacio-real", label: "% Dedicació real" }, " i ", { to: "/panell-previsio-dedicacio", label: "Previsió dedicació" }, ", «Detall per» també pot agrupar les hores per àmbit del projecte, i el nou filtre «Àmbit» compta només les hores dels àmbits triats (també «Sense àmbit»), en l'ocupació i en l'exportació."]
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: ["Despeses indirectes als projectes: si s'activa a ", { to: "/administracio/configuracio", label: "Configuració general" }, " › Projectes (ara ve desactivat), cada projecte té a «Dades › Gestió del projecte» el camp «Despeses indirectes (%)». El «Resum» calcula aquest percentatge sobre les despeses totals (original, previst i executat), el mostra en una fila pròpia i el suma a la targeta «Despeses». És orientatiu: no canvia el resultat ni els informes."]
    }
  ]
},
{
  date: "2026.11.06",
  items: [
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, " es pot filtrar per diversos projectes alhora, o per tipus de projecte o per àmbits: trieu primer «Projectes», «Tipus» o «Àmbits» i després tants com calgui (també «Sense tipus» o «Sense àmbit»). Com amb un sol projecte, es veuen només els seus moviments i el saldo comença a 0 l'1 de gener. Abans només es podia triar un projecte, o calia la taula dinàmica."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Nova pestanya ", { to: "/tresoreria?pestanya=conciliacio", label: "Conciliació" }, " a Tresoreria per conciliar els comptes amb el banc: pugeu l'extracte en format Norma 43 (el «Cuaderno 43» que es descarrega de la banca en línia) i cada moviment es compara amb les línies de Tresoreria. Els que coincideixen clarament es concilien sols: les factures i despeses pendents queden cobrades o pagades amb la data del banc i validades. La resta surten amb propostes (també cobraments parcials i diverses línies que sumen l'import), es poden triar a mà, convertir en una operació de tresoreria o en una despesa pagada, marcar com a traspàs entre comptes o ignorar, i tot es pot desfer. Les regles («si el concepte conté…») resolen soles les comissions i altres moviments sense document. El saldo final de l'extracte passa a ser el saldo real del compte. Funciona amb diversos comptes, en un o més fitxers."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, ", marcar com a validada una factura, un ingrés o una despesa pendent també la marca com a cobrada o pagada en la data de la línia (si en té de parcials, el que queda pendent s'hi afegeix com un cobrament o pagament parcial). Si la data encara no ha arribat, es demana el dia del cobrament o del pagament, i el document i les línies del projecte passen a aquesta data. Desmarcar-la ho torna a deixar com estava."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "El PDF d'una factura, despesa o dieta s'obre encara que el nom del contacte o el número tinguin caràcters com «/», «#», «?» o «%»: abans la pestanya del PDF deia «Not Found»."
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Hores"],
      text: "El «Cost per hora» de cada línia de la planificació d'un projecte surt de les jornades de la persona: cada dia laborable de la línia amb la jornada que el cobreix, de manera que una línia que travessa un canvi de jornada mostra la mitjana ponderada. Es recalcula quan canvien les jornades, i la previsió del projecte també: abans quedava congelat al preu del dia en què la línia es va guardar (a l'ACTGI 24-27 de l'Arran de Terra, línies del 2025 al preu de 2023). El cost per hora de cada jornada es calcula amb les hores de l'any a «Anys», també quan s'afegeix o es canvia un any."
    }
  ]
},
{
  date: "2026.11.04",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Les Novetats només mostren els canvis dels mòduls que fas servir: les de logística a qui té permisos de comandes (sòcies, oficina, transportistes) i les de projectes, hores, diners, subvencions, informes i integracions a qui té permís de projectes o d'hores. Les d'administració, a les administradores, que ho veuen tot."
    }
  ]
},
{
  date: "2026.11.03",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Nova pestanya en proves «Models 303 i 390» a ", { to: "/iva?pestanya=models", label: "IVA" }, ": les caselles de l'autoliquidació d'IVA de cada trimestre (303) i la suma de l'any (390), a partir de les factures emeses i rebudes, amb els documents de cada casella. Les línies al 0 % es classifiquen des del detall, diversos documents alhora o aplicant-ne la proposta (la del mateix contacte o segons el país): exemptes, exportacions, lliuraments intracomunitaris, no subjectes (també per localització) i inversió del subjecte passiu a les emeses; adquisicions intracomunitàries i inversió del subjecte passiu a autoliquidar a les rebudes. Els tipus de despesa marcats com a «Béns d'inversió» (Taules auxiliars) van a les seves caselles. «Any (390)» mostra el model 390 amb la seva numeració. Cada trimestre i el 390 es poden marcar com a presentats (data, tipus de declaració i justificant): se'n desen les caselles i els documents, la pantalla avisa si després canvia algun document d'aquell període, i les quotes a compensar del període següent surten de la declaració presentada. La prorrata definitiva es fixa al T4 i la regularització va a la casella 44. «Fitxer per a l'AEAT» descarrega el 303 o el 390 en el format dels dissenys de registre de l'AEAT, per importar-lo a la Seu electrònica; les dades d'activitat, IAE i CNAE es posen a Configuració › Models d'IVA. Les despeses (tiquets, dietes…) no compten. Són xifres orientatives per contrastar amb la gestoria."]
    },
    {
      type: "Novetats",
      modules: ["Diners", "Informes"],
      text: ["Cobraments i pagaments parcials: a les factures emeses, als altres ingressos, a les factures rebudes i a les despeses pots afegir cobraments o pagaments parcials, cadascun amb la data i l'import. El document queda «Cobrat» o «Pagat» quan sumen el total (no el poden superar), i fins llavors surt com a «Parcial» a les llistes, amb el que queda pendent. A ", { to: "/tresoreria", label: "Tresoreria" }, " i a la Previsió econòmica cada cobrament o pagament parcial és un moviment en la seva data, que es valida per separat, i el que falta queda previst en la data prevista de cobrament o de venciment."]
    }
  ]
},
{
  date: "2026.11.02",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Hora de tancament de la ruta (14 h per defecte): a partir d'aquesta hora del dia laborable anterior una sòcia ja no pot entrar comandes per a aquella ruta i dia, ni recollides de matí; a les rutes de tarda, el mateix dia a partir de les 10 h, una recollida nova només es pot afegir a una recollida que ja tingui per aquell dia. Surt un avís de ruta tancada amb la propera data d'una ruta de la seva població; «Segueix» la posa a la comanda (també la ruta, si és una altra). Aquestes comandes porten la senyal «Ruta tancada, redirigida» a la llista, amb la ruta i el dia d'on venen. Entre l'hora límit i la de tancament la comanda va fora de temps: s'hi obre una incidència i porta el recàrrec, ara un % fix per comanda (0 % per defecte: es posa a Configuració). L'oficina pot entrar comandes després del tancament, amb recàrrec. Els festius de tothom ja no compten com a dia laborable: amb el dilluns festiu, les comandes de dimarts tanquen divendres. L'hora i el text es canvien a ", { to: "/administracio/configuracio", label: "Configuració general" }, " → Logística."]
    }
  ]
},
{
  date: "2026.11.01",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Nou mapa a «Poblacions i rutes»: les comarques amb servei per dia de repartiment. Tria una comarca per veure'n les poblacions, les rutes i les franges."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: ["El Resum d'un contacte mostra les hores dedicades als seus projectes, en total i projecte per projecte, per a cada any i a l'històric."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["Pujar el PDF d'una factura o despesa rebuda per llegir-ne les dades ja funciona: abans sempre donava l'error «No PDF file was provided»."]
    }
  ]
},
{
  date: "2026.10.31",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma", "Administració"],
      text: ["Mínim de seguretat per a les claus de pas, igual per a totes les entitats: 10 caràcters com a mínim, que no sigui una clau comuna i que no contingui el nom o el correu de la persona ni el nom de l'entitat. Les claus d'abans continuen funcionant; qui entra amb una que no compleix el mínim rep un avís amb l'enllaç per canviar-la. A ", { to: "/administracio/usuaries", label: "Usuàries" }, ", el recomanat és enviar l'enllaç perquè cada persona triï la seva clau, també en donar d'alta una usuària nova; posar-la a mà continua sent possible."]
    },
    {
      type: "Correccions",
      modules: ["Plataforma", "Logística", "Hores"],
      text: ["Millores de seguretat: cada persona només arriba a les dades i accions dels seus permisos, també en casos poc habituals que encara ho permetien, i els documents en PDF que es generen (factures, pressupostos, albarans) tenen adreces que no es poden endevinar. L'enllaç per canviar la clau de pas caduca al cap d'una hora: si arriba tard, se'n demana un de nou."]
    },
    {
      type: "Correccions",
      modules: ["Logística", "Informes"],
      text: ["L'", { to: "/estadistiques-incidencies", label: "Informe d'incidències" }, " compta també les incidències creades l'últim dia del mes o de l'any, que no hi sortien."]
    }
  ]
},
{
  date: "2026.10.30",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: ["Els projectes es poden facturar «Per projecte» (com fins ara) o «Per hores». Per hores, l'ingrés previst són les hores previstes pel preu/hora del projecte, el pressupost s'edita com una llista de persones i hores (les fases continuen a «Mostra les fases») i el resum mostra el que queda «Per facturar». Les línies ja facturades conserven l'import de la factura. El valor per defecte dels projectes nous es tria a ", { to: "/administracio/configuracio", label: "Configuració general" }, ". Tots els projectes mostren ara al resum el «Preu/hora» que en surt: (ingressos − despeses) / hores."]
    },
    {
      type: "Novetats",
      modules: ["Informes", "Projectes"],
      text: ["La ", { to: "/previsio", label: "Previsió econòmica" }, " té dues pestanyes: «Resum global», la d'abans, i «Resum per projectes», amb els ingressos previstos, les factures i despeses i l'IVA no deduïble de cada projecte, agrupables per projecte, tipus de projecte o àmbit, i per any. Per a cada projecte calcula la «Despesa de nòmines que pot cobrir» (ingressos menys les altres despeses, 0 si perd diners) i, a sota, les «Nòmines que falten per cobrir» si entre tots no arriben a les nòmines previstes."]
    },
    {
      type: "Novetats",
      modules: ["Diners", "Projectes"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, " › Moviments bancaris, el botó «Edita dates» permet canviar la data dels moviments pendents (els cobrats o pagats no es poden moure) i desar-les totes alhora. Es canvia també la «Previsió pag.» de les línies dels projectes, la «Previsió cobrament» i el «Venciment» de les factures emeses i altres ingressos, i el «Venciment» de les factures i despeses rebudes."]
    },
    {
      type: "Millores",
      modules: ["Informes", "Projectes"],
      text: ["A ", { to: "/panell-detall-economic", label: "Ingressos i despeses" }, ", els imports de la periodificació surten com a «Periodificació» a les columnes Fase i Subfase, en lloc d'un guió."]
    },
    {
      type: "Millores",
      modules: ["Plataforma", "Administració"],
      text: ["Les usuàries tenen un «Nom a mostrar», el nom amb què les saluda l'Inici. Si no en tenen, les sòcies de logística es veuen amb el nom complet («Bon dia, La Dotzena» i no «Bon dia, La») i la resta amb el primer nom. Es canvia a ", { to: "/administracio/usuaries", label: "Administració · Usuàries" }, "."]
    }
  ]
},
{
  date: "2026.10.29",
  items: [
    {
      type: "Novetats",
      modules: ["Integracions", "Logística", "Administració"],
      text: ["API d'integració per a les sòcies: el programa de gestió d'una sòcia pot crear, actualitzar i anul·lar les seves comandes i punts d'entrega sense passar pel CSV, amb les mateixes normes que a l'aplicació (només es modifiquen les comandes pendents, data a partir de demà, recàrrec fora de temps, preu calculat per la Diligència). Cada comanda porta el seu identificador i no es duplica mai. L'oficina crea i revoca les claus a ", { to: "/administracio/usuaries", label: "Administració › Usuàries" }, ", a la fitxa de cada sòcia (Claus d'API)."]
    },
    {
      type: "Millores",
      modules: ["Projectes", "Diners"],
      text: "Al pressupost i a les fases d'un projecte, l'etiqueta del document de cada línia (columna «Doc.») és verda si el document està cobrat o pagat i vermella si encara està pendent, segons el que hi ha marcat al requadre «Pagament» del document. Passant-hi el ratolí ho diu en paraules."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "A l'«Assignació de documents» d'una línia de projecte, un ingrés ja assignat porta l'enllaç «Veure document», com les factures i les despeses."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, ", a «Moviments bancaris», el botó «Mostra-ho tot» llista tots els moviments de l'any sense pàgines (es recorda per al navegador). I els filtres per columna tornen a la primera pàgina: abans es quedaven a la pàgina on eres i semblava que només filtressin aquella pàgina."]
    }
  ]
},
{
  date: "2026.10.27",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Rutes tancades amb motiu i ruta alternativa: a ", { to: "/rutes-dies", label: "Rutes i dies" }, " l'oficina tanca una ruta un dia (els festius no la tanquen sols), n'escriu el motiu i, si cal, tria una ruta alternativa un altre dia. Les sòcies de les poblacions d'aquella ruta la veuen a la comanda des de 10 dies abans, amb la data ja posada. Les sòcies entren ara a ", { to: "/avisos", label: "Avisos" }, ": les rutes tancades dels propers dies amb el motiu i la ruta alternativa, els festius de l'any i, si n'hi ha, el recordatori de factures pendents (que ja no surt en una finestra)."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Al menú, «Rutes i punts» té una sola entrada per a les pantalles de rutes, ", { to: "/poblacions-rutes", label: "Poblacions i rutes" }, ": Rutes i dies, el Simulador, Poblacions i punts i Rutes són pestanyes a dalt de tot."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Nou ", { to: "/simulador-logistic", label: "Simulador" }, " (Rutes i punts): tries la població, el tipus de servei, els kg, el magatzem d'origen i si hi ha recollida a finca, i et diu la ruta, el dia i el preu desglossat (tarifa, descomptes per volum i multientrega, recàrrec fora de temps), igual que el d'una comanda real i sense desar res. L'oficina hi tria primer la sòcia i pot exportar el pressupost (.ods). Cada sòcia té un magatzem per defecte: l'oficina el posa a ", { to: "/usuaries", label: "Sòcies" }, " i, si encara no en té, la sòcia el pot desar des del simulador."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A ", { to: "/comandes", label: "Comandes" }, ", l'exportació «Per al planificador de rutes (.csv)» té una columna nova al final, «ID COMANDA», amb el número de la comanda."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Fitxa de punt d'entrega (", { to: "/clientes", label: "Punts d'entrega" }, "): el sector va abans de la raó social, el NIF té una ajuda nova, per a un particular l'horari de contacte és sempre de 8 a 19 h, i a sobre de l'horari surten els dies i les franges en què passem per la població triada."]
    }
  ]
},
{
  date: "2026.10.26",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Nova pantalla ", { to: "/irpf", label: "IRPF" }, " (Diners): l'IRPF que es paga a Hisenda cada trimestre (model 111), el ja pagat (com a Tresoreria: les nòmines quan estan pagades), el pendent, l'endarrerit i el proper pagament, i el detall de cada nòmina, factura i despesa rebuda amb retenció (base, % i import). Es pot filtrar per any, trimestre i origen."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["A ", { to: "/bestretes", label: "Bestretes" }, " hi ha un filtre «Mes»: sense triar persona, mostra les bestretes de totes les persones d'aquell mes, amb els totals, el compte bancari i els botons per veure-les i pagar-les."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, " les nòmines d'un mes surten en una sola línia per compte bancari (i per data de pagament, si n'hi ha de diferents), en lloc d'una línia per persona. L'IRPF, la Seguretat Social i «Altres», que es paguen d'un cop per a diversos mesos, surten en una línia per data de pagament (l'IRPF, una per trimestre, separant les nòmines encara no pagades). La línia porta les persones al contacte, enllaça a les bestretes del mes (o a la pantalla IRPF), i validar-la valida totes les nòmines que agrupa."]
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: ["Les línies del pressupost d'un projecte es poden reordenar arrossegant-les per la nansa ⋮ de l'esquerra, dins de la mateixa fase (ingressos amb ingressos, despeses amb despeses). L'ordre es desa amb «Guardar», tant des del projecte com des de la fitxa d'una factura o despesa."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A la fitxa d'una factura, ingrés, despesa, tiquet o dieta assignada a un projecte, la línia del projecte que porta aquest document surt marcada (fons groc i vora a l'esquerra), i el botó «Ves a la línia d'aquest document» hi porta directament, sense haver de buscar-la amb Ctrl+F."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Comandes fora de temps: a ", { to: "/rutes", label: "Rutes" }, " es marca quines són «Ruta de tarda»; les seves recollides es poden informar fins a les 10 h del mateix dia (les rutes amb «TARDA» al nom ja ho porten marcat). Les hores límit es miren a l'hora d'aquí i no a la del servidor, i tornar a desar una comanda ja no la marca fora de temps per error. Les marques posades per error en comandes encara obertes s'han tret."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Les comandes informades tard es diuen «Comanda fora de temps» (no «express»): l'albarà només hi porta un triangle d'avís ben visible, i la línia de factura diu «Fora de temps +N %»."]
    },
    {
      type: "Novetats",
      modules: ["Plataforma"],
      text: ["A ", { to: "/administracio/configuracio", label: "Configuració general" }, " es pot triar la zona horària de l'entitat (per defecte, Europe/Andorra): és la que decideix quin dia és una data i les hores límit de les comandes."]
    }
  ]
},
{
  date: "2026.10.25",
  items: [
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Les comandes fora de temps compten els dies laborables: l'hora límit és la del dia laborable anterior a l'entrega. Una comanda per a dilluns va tard a partir de l'hora límit de divendres (i tot el cap de setmana), i una per a dimarts és a temps fins a l'hora límit de dilluns. Els dies laborables (de dilluns a divendres si no es diu res) es marquen a ", { to: "/administracio/configuracio", label: "Configuració general" }, " → Logística."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "Tresoreria" }, ", un «Saldo real» o «Saldo bancari» anotat durant l'any ja compta al saldo de la taula mensual també en el mode «Des de l'inici d'any», i un d'anotat per a més endavant compta en tots dos modes. Abans només entrava al «Saldo avui», i els dos modes podien acabar l'any amb saldos diferents. Els mesos amb un ajust de saldo porten un * al saldo i el detall al gràfic."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: ["Totes les adreces de l'aplicació són en català: ", { to: "/contactes", label: "…/contactes" }, ", ", { to: "/tasques", label: "…/tasques" }, ", ", { to: "/comandes", label: "…/comandes" }, ", …/administracio/usuaries, etc. Les adreces antigues (correus, codis QR de les etiquetes, adreces desades i els accessos fixats a Inici) continuen funcionant: porten a la nova."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: ["L'aplicació s'obre a l'arrel de l'adreça de l'entitat, sense «/stats/» (p. ex. …esstrapis.org/projectes), i les pantalles d'Administració són ara a …/administracio/. Les adreces antigues (correus, codis QR de les etiquetes, adreces desades) continuen funcionant: porten a la nova."]
    }
  ]
},
{
  date: "2026.10.24",
  items: [
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["Un any sense «% IVA deduïble» a Taules auxiliars › Anys compta ara com a 100 % a tot arreu, i els anys que el tenien buit s'han posat a 100 %. A ", { to: "/iva", label: "IVA" }, " i a Tresoreria comptava com a 0 % (no deduïa res de l'IVA suportat), i en saldar-lo agafava el % de Configuració. Els resultats dels projectes no canvien: ja el comptaven com a 100 %."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["Els pagaments d'IVA de ", { to: "/tresoreria", label: "Tresoreria" }, " i d'", { to: "/iva", label: "IVA" }, " van al termini del model 303: el 20 d'abril, juliol i octubre, i el 30 de gener pel quart trimestre. Anaven al 30 i al 20 de gener, al revés."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["Les factures en esborrany ja no compten com a IVA repercutit a ", { to: "/iva", label: "IVA" }, " ni a Tresoreria, i no es poden saldar: encara no són factures. A Tresoreria segueixen sortint com a ingrés previst. A més, «Salda» s'activa sempre que hi ha documents marcats."]
    },
    {
      type: "Correccions",
      modules: ["Informes"],
      text: ["Amb l'any fiscal de setembre a agost, «Any inici» d'", { to: "/panell-projectes", label: "Informes › Projectes" }, " mostra l'any fiscal (2026/27) en lloc de l'any 2026."]
    },
    {
      type: "Correccions",
      modules: ["Logística", "Informes"],
      text: [{ to: "/estadistiques-incidencies", label: "Informe d'incidències" }, " i ", { to: "/estadistiques-comandes", label: "Informe de comandes" }, " s'obren a l'any actual: obrien el 2027, encara buit, i tot sortia a 0."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "Hores" }, ", «Entrada festiu» (i qualsevol finestra) tancada sense desar i tornada a obrir de seguida ja no desapareix en escriure la data."]
    },
    {
      type: "Millores",
      modules: ["Diners", "Hores"],
      text: [{ to: "/tresoreria", label: "Tresoreria" }, " ja no es torna a calcular sencera cada vegada que algú imputa hores o es recalculen els totals d'un projecte, i una factura, despesa o ingrés nou només en refà la part que li toca: obrir-la i canviar-ne els filtres és ràpid tot el dia, no només a primera hora."]
    },
    {
      type: "Millores",
      modules: ["Logística", "Administració"],
      text: ["Les llistes de contactes de la fitxa de contacte (punts de recollida), ", { to: "/contactes", label: "Contactes" }, " (contactes amb comandes), Usuàries i Facturar comandes es carreguen amb una consulta lleugera: abans podien trigar fins a 25 segons i alentir tota l'aplicació."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: ["Les pàgines carreguen més lleuger: les consultes que sortien dues o tres vegades seguides (la persona connectada, la configuració de l'entitat, el registre de jornades, les metadades d'administració) ara es fan un sol cop."]
    }
  ]
},
{
  date: "2026.10.23",
  items: [
    {
      type: "Millores",
      modules: ["Diners"],
      text: [{ to: "/factures-rebudes", label: "Despeses" }, " carrega molt més de pressa: les factures, despeses i nòmines del període arriben només amb el que la llista mostra i exporta, i es guarden en memòria fins que algú en canvia alguna."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["La llista de ", { to: "/comandes", label: "Comandes" }, " carrega més de pressa: els números de les pestanyes d'estat arriben en una sola consulta lleugera en lloc de set, que alentien tota l'aplicació. Amb el filtre de «Preu», les pestanyes ara compten només les comandes d'aquest preu. També carreguen més lleugeres ", { to: "/operacions", label: "Operacions" }, ", ", { to: "/diposits", label: "Dipòsits" }, ", ", { to: "/punts-recollida", label: "Punts de consum" }, ", els comptadors d'", { to: "/incidencies", label: "Incidències" }, " i el formulari de comanda."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["A la llista de ", { to: "/comandes", label: "Comandes" }, ", la columna «Senyals» mostra si la comanda té incidències (en vermell mentre n'hi ha alguna d'oberta) i el seu filtre tria qualsevol senyal: incidència, express, recollida tard, setmana vinent, refrigerada, recollida, transferència, última milla o fràgil. «Última milla» ja no és una pestanya d'estat, la columna «Lliurada» ja no hi és, i en seleccionar comandes es veuen les caixes i els kg de la selecció."]
    }
  ]
},
{
  date: "2026.10.22",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["A ", { to: "/poblacions-rutes", label: "Poblacions i rutes" }, ", l'oficina pot treballar les franges horàries amb un full de càlcul: «Exporta franges (.ods)» descarrega una fila per ruta (la franja de la ruta) i una per cada població (la franja pròpia; buida, fa servir la de la ruta), i «Importa franges» llegeix el fitxer editat, ensenya què canviarà i quines files tenen errors, i desa els canvis en confirmar. Les hores es poden escriure com «9», «9:30» o «9h30». La importació només canvia franges: no afegeix ni treu poblacions de les rutes."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["Mentre es genera el PDF d'una factura o pressupost, el botó «PDF» mostra que està treballant, i si no es pot generar surt un avís."]
    },
    {
      type: "Millores",
      modules: ["Logística", "Diners"],
      text: [{ to: "/comandes-per-facturar", label: "Facturar" }, " carrega les comandes lliurades molt més de pressa i ja no alenteix la resta de l'aplicació, i les factures s'obren abans: el document es demana alhora que les llistes del formulari i les fases de tots els projectes a la vegada."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["PDF de les factures i pressupostos: una línia ja no queda partida entre dues pàgines (abans podia sortir una segona pàgina amb només el final d'una línia) i una línia de dues files ja no es trepitja amb la següent. Els imports porten el símbol € en lloc de «EUR», i les columnes fan menys salts de línia."]
    }
  ]
},
{
  date: "2026.10.21",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Comandes fora de temps: una comanda per a l'endemà informada després de l'hora límit ja no passa a un altre dia de la ruta. Es queda per al dia triat, abans de desar-la surt un avís, porta un recàrrec (25 % per defecte, escrit sota el preu) i l'albarà diu «COMANDA EXPRESS». L'oficina el treu desmarcant «Recàrrec per incidència» a la comanda. Les recollides informades tard (de tarda, el mateix dia a partir de les 10 h; de matí, el dia abans a partir de l'hora límit) també avisen, sense recàrrec. A ", { to: "/comandes", label: "Comandes" }, " totes les marques d'una comanda són ara icones a la columna «Senyals» (express, recollida tard, setmana vinent, refrigerada, recollida, transferència, última milla, fràgil; passa-hi el ratolí per veure què volen dir), les que van tard amb una franja vermella; les files ja no es pinten de gris ni de vermell, i els descomptes i el recàrrec s'escriuen sota el preu en lloc de les boles de colors. La columna «Entrega» ja no hi és (la refrigerada és el floc de neu); el filtre per tipus d'entrega és ara el de «Senyals». Els textos, l'hora de les recollides de tarda i el recàrrec es canvien a ", { to: "/administracio/configuracio", label: "Configuració general" }, " → Logística."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: [{ to: "/poblacions-rutes", label: "Poblacions i rutes" }, " diu a quina hora hi passem: cada ruta té la seva franja horària (p. ex. «de 9 a 14 h») i una població pot tenir-ne una de pròpia (p. ex. «a les 7 h»). L'oficina les posa amb el botó «Franges» o a ", { to: "/rutes", label: "Rutes" }, ". També surt a «Quina ruta passa per…?» i a la comanda, sota la ruta triada."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Avisos de dipòsit per ruta i magatzem: a ", { to: "/administracio/avisos-diposit", label: "Taules auxiliars › Avisos de dipòsit" }, " es pot posar un text per a cada combinació de ruta de destí i magatzem d'origen (p. ex. fins quan s'ha de deixar el paquet). En fer una comanda surt destacat en triar el magatzem; si no n'hi ha cap, surt el text del magatzem com fins ara."]
    },
    {
      type: "Novetats",
      modules: ["Logística", "Diners"],
      text: ["Les factures que crea «Facturar» des de les comandes poden portar un concepte al PDF, amb el mes de les comandes: «Serveis logístics_{Mes}_{any}» dona «Serveis logístics_Octubre_2026» (també {mes}, {MES} i {mm}). El text es defineix a ", { to: "/administracio/configuracio", label: "Configuració general" }, " → Logística, i el concepte es pot canviar a la factura mentre és un esborrany."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: [{ to: "/comandes", label: "Comandes" }, ": el filtre de Ruta mostra només les comandes de les rutes marcades des del primer clic, també als comptadors i als totals. Abans anava un clic endarrerit i podia mostrar comandes d'altres rutes."]
    },
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["El calendari oficial de festes laborals a Catalunya 2027 ja és a ", { to: "/dedicacio", label: "Hores dedicades" }, " com a festius de totes: 1 i 6 de gener, 26 i 29 de març, 1 de maig, 24 de juny, 11 de setembre, 12 d'octubre, 1 de novembre i 6, 8 i 25 de desembre. Els que ja s'havien afegit a mà no es dupliquen. A ", { to: "/resum-hores", label: "Hores anuals" }, ", el 2027 compta 9 festius estatals i 3 de Catalunya, sense avisos de màxim superat."]
    },
    {
      type: "Novetats",
      modules: ["Administració", "Hores"],
      text: [{ to: "/administracio/festius", label: "Taules auxiliars › Festius de totes" }, ": la llista dels festius estatals i de Catalunya, per crear-los, canviar-los o esborrar-los. Es pot buscar per any (p. ex. «2027»). També es continuen posant des d'Hores dedicades."]
    },
    {
      type: "Millores",
      modules: ["Informes", "Diners"],
      text: [{ to: "/tresoreria", label: "Tresoreria" }, ", ", { to: "/panell-detall-economic", label: "Ingressos/Despeses" }, ", Preu hora, Dedicació, Previsió dedicació, % Dedicació real i Justificacions carreguen molt més de pressa: el servidor recorda els càlculs i només els refà quan canvien les dades. Canviar de filtre, d'any o entre Previsió i Execució és gairebé immediat."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Les pàgines carreguen abans: les dades que necessiten es demanen alhora, i el punt de Tasques del menú es comprova amb una consulta lleugera un cop carregada la pàgina."
    },
    {
      type: "Novetats",
      modules: ["Administració"],
      text: [{ to: "/administracio/configuracio", label: "Configuració general" }, " › Memòria cau: l'estat de la memòria del servidor, el temps de càrrega de cada informe i un botó per buidar-la."]
    }
  ]
},
{
  date: "2026.10.20",
  items: [
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["La llista de ", { to: "/comandes", label: "Comandes" }, " surt per defecte sense agrupar i recorda l'opció d'«Agrupa per» que triïs."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Transferències: ja no es pot iniciar ni finalitzar la transferència d'una comanda cancel·lada o facturada. Operacions: una comanda lliurada continua al dia («1 de 1 fetes») i es pot desfer. L'albarà mostra els horaris com «De 9:30 a 13:30» i els quilos amb coma. La importació CSV mostra el mateix preu que es desa. Millores de text i de mida en mòbil a les comandes i al repartidor."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "La base sense descompte i el descompte del formulari coincideixen amb el PDF. Al PDF, la columna de les línies amb descompte es diu «Import brut». Els preus i quantitats de les línies es mostren amb coma decimal. Les dietes accepten quilòmetres amb decimals, les nòmines ja no mostren «(null%)», la fila «Sense data» de Tresoreria no suma al saldo final i la llista de pressupostos mostra el concepte del pressupost."
    },
    {
      type: "Correccions",
      modules: ["Hores", "Informes"],
      text: "Dedicació: qui només veu les seves hores compara les seves hores fetes amb les seves hores previstes. La distribució setmanal de la jornada accepta decimals, un període nou es desa amb l'esquema per defecte, l'exportació de totals per persona ja no talla els noms amb punt, i un mes amb jornada i sense hores mostra 0 %."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "La planificació d'un projecte mare mostra els fills actius com a actius, i Ingressos/Despeses mostren el nom de la mare. Arrossegar dins d'un mes al Gantt ja no desa dates invertides. Els anys d'«Imports per any» surten ordenats, la cerca de projectes accepta &, # i +, i una data impossible com 31/02/2026 als pressupostos es refusa en lloc de convertir-se en una altra."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Una comanda nova amb recollida a la finca ja no s'afegeix a una recollida que ja està processada o lliurada: se'n crea una de nova per aquell dia."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "El preu d'una comanda no facturada (pendent, processada, lliurada…) es torna a calcular quan en canvien els quilos, les caixes, la ruta o el tipus de servei, a la fitxa i a l'edició ràpida; si es desa sense canvis conserva el preu, i les facturades mantenen el de la factura. Una comanda de recollida (-R) no es canvia a mà: segueix les comandes que recull, i si es canvia la data d'una d'aquestes passa a la recollida del nou dia. A Facturar, l'avís de comandes que encara són en una factura enllaça cada comanda i la factura."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Ja no es pot posar una data de recollida a la finca que ja ha passat. En obrir una comanda pendent amb la recollida passada, la data es mou al pròxim dia de la ruta i, en desar-la, s'afegeix a una recollida d'aquell dia."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Obrir i desar una comanda sense canvis ja no la converteix en transferència: les comandes lliurades, facturades o anul·lades conserven sempre la seva, i en les obertes només es recalcula si canvies el punt de recollida, la ruta o la data. L'avís de canvi d'estat en bloc de comandes facturades ja no diu «Comanda ja processada»."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Les comandes facturades o lliurades ja no canvien de preu: ni el descompte per volum quan s'afegeix, s'anul·la o es mou una altra comanda del mateix dia i ruta, ni l'edició ràpida de la llista (que només recalcula les pendents i ja no les converteix en transferència). Desar una comanda sense canvis ja no la converteix en una transferència amb data passada."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Les comandes de recollida a finca (-R) es cobren amb la tarifa del que recullen (refrigerada si alguna ho és). Esborrar un esborrany de factura només torna a «Lliurada» les comandes que encara hi estaven facturades. Facturar ja no compta les comandes lliurades que encara són en una factura: surten en un avís a part."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "Bestretes: amb una distribució setmanal es paga la part d'una setmana completa (hores setmanals / 40 × salari), i Persones › «Crear bestretes» calcula els mateixos imports que «Crea». Hores anuals: els dies pendents i el màxim del conveni es calculen a la mateixa escala, i les persones amb mesos a 0 h tenen un saldo coherent. Previsió dedicació: les línies «Total» que travessen el canvi d'any compten els festius dels dos anys."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Ingressos i Despeses: el filtre «Sèrie» torna a mostrar els ingressos rebuts i les despeses d'aquella sèrie. Línies dels documents: la quantitat es guarda amb 2 decimals i un tercer s'arrodoneix en escriure'l, de manera que els totals que es veuen són els que es guarden."
    },
    {
      type: "Correccions",
      modules: ["Diners", "Hores"],
      text: "Tresoreria › Per projecte: en mode «Des d'avui» el saldo a 31/12 coincideix amb el d'«Inici d'any», i la taula dinàmica s'actualitza en triar un projecte; les línies d'IVA pendent de saldar s'exporten arrodonides. A les exportacions d'hores, la columna Hores torna a ser numèrica i es pot sumar."
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Els projectes grans s'obren molt més de pressa (el pressupost i els moviments es dibuixen quan s'obre la seva pestanya, i escriure en una línia ja no redibuixa totes les línies), i el calendari de les dates de les últimes línies del pressupost ja no queda tallat."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Projectes: no es pot guardar una data final anterior a la d'inici; el Codi buit avisa en català, el total diu «1 projecte» i «Exporta» (també a Projectes mare) surt amb capçaleres en català i dates dd/mm/aaaa."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "Jornades: no es pot desar un període que acabi abans de començar ni amb hores negatives. % Dedicació real i Previsió: les persones sense jornada surten com a «s/j». A Bestretes, les hores que inclouen vacances i festius personals es diuen «Treballades + vacances». El PDF del registre de jornades mostra dates dd/mm/aaaa i «3 h 30», les exportacions d'hores tenen capçaleres en català, i en crear festius per rang el missatge compta només els dies que es desaran."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Comandes: el filtre de la columna Preu busca el preu que es mostra (amb coma o punt), els quilos admeten decimals sense avís del navegador, els indicadors porten separador de milers, i les comandes de punt de consum mostren els quilos amb coma i el mateix nom del punt a tot arreu. Incidències: el temps mitjà de tancament segueix els filtres i s'actualitza en tancar-ne una. Una comanda no es pot crear sense ruta, punt d'entrega i data prevista."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Ingressos i Despeses: en triar una sèrie només surten les factures d'aquella sèrie; les nòmines de persones esborrades ja no donen errors, i canviar els filtres ràpidament ja no deixa resultats d'un filtre anterior. Tresoreria: en filtrar per projecte, la previsió comença a 0 i mostra només aquell projecte."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Exportacions: Contactes i Tresoreria exporten només el que mostra la pantalla amb els filtres aplicats; a Tresoreria els imports i el saldo surten arrodonits a cèntims; a Despeses les nòmines porten número i persona, i a Pressupostos surten la data, el concepte i el client."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Nòmines: la «Despesa total» surt amb dos decimals i el codi com al llistat. Dietes: el detall del projecte surt amb les fases abans de guardar. Pressupostos: marcar «Acceptat» posa la data d'avui si no n'hi ha."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Les dedicacions de tipus «Total» de menys de quinze dies ja compten a les hores i al cost previstos del projecte (els totals es recalculen sols). Subvencions mostra els imports per any de la fitxa (total, a justificar i cofinançament), igual que Justificacions."
    },
    {
      type: "Correccions",
      modules: ["Subvencions"],
      text: "Justificacions: l'import a justificar i les llistes segueixen l'any triat (o sumen tots els anys amb «Tots»); les justificacions de factures sense mes ja no desapareixen en triar un any; les hores previstes surten de la previsió actual del projecte, i el filtre «Estat projecte» també s'aplica a les bestretes i factures justificades."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "Bestretes: el mes en què canvia el període, el salari teòric es reparteix per dies entre els dos salaris. Hores anuals: amb una distribució setmanal compten les hores del cap de setmana i només els dies amb hores. % Dedicació real i Previsió dedicació (setmanal): les setmanes de canvi d'any tenen etiquetes diferents i només comparen els dies de l'any triat."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Ingressos i Despeses: el filtre «Tipus» ja mostra només els documents d'aquest tipus (llista, totals i exportació). Tresoreria: els botons d'any carreguen les dades de l'any triat. IVA i Tresoreria hi compten els documents vinculats només a un projecte mare."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Els preus unitaris de les línies de pressupostos i factures conserven fins a 4 decimals (abans es desaven amb 2 i el total canviava en desar), també al PDF. En eliminar una factura esborrany, la línia de pressupost associada torna a quedar pendent de facturar."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Una comanda que torna de Lliurada a un estat anterior ja no conserva la data de lliurament. Quan es recull una comanda de recollida en finca (-R), les comandes que recull també queden recollides, i les recollides en finca ja no mostren el pas «Dipositada». La importació per CSV conserva els decimals dels quilos (amb coma o punt) i accepta menys d'1 kg."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Desar un projecte ja no duplica les files de la periodificació ni les dades de subvenció (les còpies que hi havia s'esborren soles). Al pressupost, en entrar amb el tabulador en una quantitat o un preu de 1.000 o més, el que s'escriu substitueix el valor en lloc d'afegir-s'hi."
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Informes"],
      text: "Els projectes esborrats ja no surten a la Previsió econòmica, a la previsió de tresoreria, a la Previsió facturació, a Projectes mare, a Estratègies ni a Intercooperació. Previsió dedicació fa servir les mateixes hores previstes que la fitxa del projecte i Prev./Real, i l'any va de gener a desembre amb tots els mesos."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Tasques: canviar l'estat d'una tasca a la Llista la mou de columna al Tauler. La llista de projectes s'ordena per nom sense distingir majúscules, també en canviar els filtres. A Moviments de la fitxa, l'import d'un document compartit és la part assignada al projecte. Preu hora: «1 projecte té despeses…» en singular."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "La distribució setmanal de la jornada es té en compte també a Bestretes, % Dedicació real, Previsió dedicació i Hores anuals. A Hores dedicades, canviar entre Calendari, Taula i Tot ja no canvia el període triat; les hores es poden escriure com 1:30, i si no es poden desar, la finestra queda oberta i diu per què."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "Registre jornades: un tram amb la sortida abans de l'entrada ja no desa hores negatives al projecte. Hores anuals: les vacances que coincideixen amb un festiu i els festius en dissabte es compten igual al resum i a la taula; el diàleg de festiu ja no desa amb Enter ni repeteix un dia ja desat. Persones: el període mostra hores, salari i percentatges amb coma decimal."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Crear o anul·lar una comanda ja no canvia el descompte multientrega de les comandes facturades o lliurades del mateix punt i dia, i la previsualització del descompte d'una comanda nova ja no compta les anul·lades. En canviar l'estat de diverses comandes alhora, si n'hi ha de facturades es demana confirmació."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Comandes: triar una sòcia al desplegable i filtrar la columna Sòcia alhora ja no fa fallar la llista; els filtres de data de les columnes esperen una data vàlida; l'edició ràpida mostra el preu amb descomptes; els percentatges porten coma decimal; la previsualització del CSV mostra el punt i el preu, i l'exportació escriu Refrigerada i Fràgil com a 1/0."
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: "Les incidències tancades es poden reobrir des d'Incidències (botó «Reobre»)."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "A la fitxa de seguiment d'una comanda, el «Carregat» del repartidor surt com a «Carregada» i fa avançar el recorregut; les comandes de recollida facturades mostren el preu i el pas Facturada; ja no s'ofereix «Recollir» en comandes lliurades, facturades o anul·lades, i una comanda lliurada sense facturar diu «Pendent de facturar»."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Tresoreria: l'IRPF de les despeses rebudes ja no queda com a previst endarrerit un cop passada la seva data; «Des de l'inici d'any» i «Des d'avui» donen el mateix saldo a final d'any, i el punt més baix previst indica l'any. IVA: el % deduïble es calcula ponderat per l'IVA (suportat × % = IVA deduït)."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "PDF de factures i pressupostos: els imports de cada línia i el descompte quadren amb els totals, i quantitats i percentatges porten coma decimal. La previsió de cobrament ja no queda abans de la data d'emissió, i la casella «Cobrada/Pagada» i la seva data van juntes. Les rectificatives sempre van en una sèrie marcada com a rectificativa: es proposa la de l'any de la factura (o, si no n'hi ha, la més recent, amb un avís), i sense cap sèrie rectificativa no es poden desar."
    },
    {
      type: "Millores",
      modules: ["Diners", "Projectes"],
      text: "Exportacions: els totals d'Ingressos i despeses i la llista de projectes inclouen l'IVA no deduïble; a l'exportació de factures l'IVA i l'IRPF de cada línia van arrodonits, amb el descompte en una columna i les columnes del client ben anomenades."
    },
    {
      type: "Correccions",
      modules: ["Informes"],
      text: "Els informes amb taula dinàmica es carreguen també en instal·lacions servides a l'arrel del domini."
    },
    {
      type: "Correccions",
      modules: ["Informes", "Projectes"],
      text: "Al Panell de projectes, «Despeses reals» ja no inclou el cost de les hores, igual que «Despeses previstes» (el cost de les hores és a «Hores reals €»): «Despeses/hora real» ja no compta les hores dues vegades i «Preu/hora real» es calcula igual que el previst. Ingressos/Despeses i Preu hora inclouen les hores sense data (a «Sense data»), com la fitxa del projecte, i tenen un nou filtre «Sense estat» per als projectes sense estat."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "A les línies de pressupost de les fases, la quantitat i el preu es mostren amb coma decimal i s'hi poden escriure milers amb punt (1.000,5); sense coma, el punt continua sent decimal (1.234 = 1,234). Un valor que no és un número ja no dona un error intern en desar: diu quina línia està malament."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Factures noves, rebudes, despeses i ingressos mostren de bon principi el mètode de cobrament que s'hi desarà. El PDF d'una factura rectificativa es titula «Factura rectificativa» i mostra la quantitat i la base quan la quantitat és negativa. Les dates dels documents ja no reculen un dia en desar des d'un navegador amb fus horari a l'est de Madrid. Els pressupostos ja no mostren «Venciment» (no es desava). A IVA › Documents pendents, les despeses surten amb el seu codi. També: «IVA %» i «IRPF %» a les línies, Justificacions amb «Tots» i «Nòmina» ben escrit."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Preus de comandes: l'edició ràpida i la importació per CSV calculen el preu com la fitxa (també les línies de punt de recollida), la fitxa mostra el descompte per volum abans de desar, i la transferència prevista ja no pot caure abans de la recollida a la granja. Reobrir una incidència n'esborra la data de tancament. A ", { to: "/clientes", label: "Punts d'entrega" }, " i a ", { to: "/contactes", label: "Contactes" }, ", «Guardar i sortir» es queda al formulari si falta alguna dada. L'exportació per al planificador de rutes ja no falla amb comandes sense telèfon."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Incidències es veu en targetes al mòbil, com Operacions. «1 comanda» i «1 caixa» en singular a Facturar i Operacions; les tarifes de Taules de logística amb dos decimals i sense columnes tallades; escanejar una comanda que no existeix diu «Comanda no trobada»; el peu del registre d'hores ja no es talla al mòbil."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["La importació de comandes per CSV a ", { to: "/comandes", label: "Comandes" }, " desa el número de comanda del proveïdor (columna provider_order_number), i si una fila no es pot crear diu per què."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["La fitxa de comanda ja no es queda en blanc quan algun punt d'entrega no té nom comercial (surt amb el seu nom), i obrir una comanda pendent i desar-la sense tocar res ja no en canvia la data prevista d'entrega ni la ruta. A ", { to: "/contactes", label: "Contactes" }, ", a ", { to: "/clientes", label: "Punts d'entrega" }, " i a la importació de punts, el nom comercial és obligatori als punts d'entrega."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Les comandes noves es creen sempre com a pendents, també les importades, i la tarifa de la ruta es comprova sempre. Les repartidores que canvien l'estat d'una comanda (per exemple «Lliurada») o la data de lliurament des de la fitxa ho veuen desat a l'acte, com a Operacions; abans el canvi es perdia sense avís. Quan s'anul·la l'última comanda que quedava en una comanda de recollida, la comanda de recollida també s'anul·la."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "Les sòcies veuen tots els punts d'entrega per fer-hi comandes, i només modifiquen els seus i els compartits. Un contacte nou d'una sòcia queda lligat a ella, no a una altra persona."
    },
    {
      type: "Correccions",
      modules: ["Hores", "Diners"],
      text: ["A ", { to: "/bestretes", label: "Bestretes" }, ", Saldo d'hores i Hores anuals, canviar ràpidament de persona i d'any ja no pot sumar dues càrregues (sortien hores dobles); a Bestretes, sense persona o sense any ja no es queda carregant."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["A ", { to: "/iva", label: "IVA" }, " i a Tresoreria, l'IVA previst fa servir el % d'IVA deduïble de cada any (Taules auxiliars › Anys), igual que l'executat i la Previsió econòmica; el de Configuració només quan l'any no en té. «Trimestres previstos» mostra el % de cada trimestre."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Al Gantt dels projectes, les caselles «Només fases» i «Línies d'ingrés» es recorden en aquest navegador: el proper projecte que obris es veu igual. «Línies d'ingrés» comença com diu el teu perfil fins que la canviïs des del Gantt. A més, canviar «Línies d'ingrés» ja no torna a desplegar les fases si tens marcat «Només fases»."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A ", { to: "/comandes", label: "Comandes" }, ", si una comanda de la selecció no es pot canviar d'estat, l'aplicació ho diu i continua amb les altres en lloc de quedar-se carregant. Les repartidores ja no veuen accions que no poden fer (canviar o anul·lar comandes facturades) ni el missatge per a les sòcies a les comandes processades, i a ", { to: "/clientes", label: "Punts d'entrega" }, " el descompte per recollida i la sòcia d'un punt els canvia l'oficina. Les incidències es queden a la seva comanda, i qui les obre i les tanca ho apunta l'aplicació."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["A ", { to: "/iva", label: "IVA" }, " l'IVA de les despeses rebudes compta com a suportat (sortia com a repercutit), i les xifres de dalt sumen el mateix que «Trimestres executats». La columna «Base» dels documents pendents mostra la base (no el total amb IVA), «IVA deduïble» mostra l'IVA que es pot deduir (no el saldo del trimestre) i el % deduïble només surt als documents rebuts."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "A les factures emeses ja es pot canviar el mètode de cobrament, per exemple si el cobrament arriba a un altre compte: es tria a la fitxa de la factura i queda a l'Historial. La resta de dades continuen bloquejades."
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Diners"],
      text: "Les línies de pressupost dels projectes guarden la quantitat i el preu amb fins a 4 decimals (0,0357 es desava com 0,04), i el total de cada línia és quantitat × preu arrodonit al cèntim a tot arreu: a la línia, al Resum, a la tresoreria del projecte i als informes. Les línies antigues on el total desat no quadrava s'han corregit."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Les línies del pressupost original sense data ja compten als totals «Original» del projecte."
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Diners"],
      text: "A «Tresoreria del projecte», les anotacions de tresoreria negatives surten a Pagaments (no a Cobraments) i, quan la seva data ja ha passat, compten com a pagades o cobrades, igual que a Tresoreria."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "A la taula dinàmica de Tresoreria, «Resultat» ja no compta els ajustos de saldo real: coincideix amb la taula mensual."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Els PDF de factures i pressupostos mantenen els accents quan el text porta un apòstrof tipogràfic (’), cometes “ ” o guions llargs, com passa sovint en copiar d'un processador de textos."
    },
    {
      type: "Millores",
      modules: ["Informes", "Hores"],
      text: ["A ", { to: "/panell-dedicacio", label: "Dedicació" }, " les persones que només tenen Hores hi veuen les seves hores, no les de tothom, igual que a Hores dedicades. Les persones de projectes continuen veient-les totes."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Els pressupostos acceptats tornen a obrir-se: la fitxa es quedava en blanc quan el pressupost tenia data d'acceptació."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Cadascú canvia de les comandes només el que li toca, també des de fora de les pantalles: el preu i els descomptes de les comandes de les sòcies els calcula l'aplicació, i les sòcies ja no poden posar-hi preu, desfer-ne la factura ni marcar-hi transferències o recollides (sí dipositar-les). Les persones de repartiment fan els moviments (dipòsit, transferència, recollida, estat) de qualsevol comanda, però la fitxa ja no els deixa canviar-ne les dades ni crear-ne. No es poden crear comandes per a avui o dies passats, ni per a demà passada l'hora límit, tampoc movent-ne la data ni ", { to: "/comandes", label: "important-les" }, ". La data de dipòsit d'una comanda lliurada o facturada ja no es pot canviar."]
    },
    {
      type: "Correccions",
      modules: ["Logística", "Plataforma"],
      text: ["A ", { to: "/clientes", label: "Punts d'entrega" }, " les sòcies canvien les dades dels seus punts però no els descomptes ni les dades de sòcia, i dels punts compartits només l'adreça. Les respostes de les ", { to: "/incidencies", label: "Incidències" }, " ja no es poden reescriure ni signar en nom d'una altra persona. Si falla l'enviament del correu de ", { to: "/contacta", label: "Contacta" }, ", el missatge es guarda igualment. Les persones que no són de l'equip no reben dades que no els pertoquen (sous, dades personals d'altres persones, xifres dels projectes) ni poden canviar les vistes de taules dinàmiques d'altres pantalles."]
    },
    {
      type: "Novetats",
      modules: ["Administració", "Projectes", "Informes", "Subvencions"],
      text: ["Any fiscal que no comença al gener: a ", { to: "/administracio/configuracio", label: "Configuració general" }, " › Projectes es tria el mes d'inici (per exemple, setembre per a un curs de setembre a agost). La fitxa de projecte, la periodificació, ", { to: "/panell-detall-economic", label: "Ingressos i despeses" }, " i ", { to: "/panell-preu-hora", label: "Preu hora" }, " agrupen els imports per aquest any, que es mostra com «2026/27», i els gràfics comencen pel seu primer mes. Opcionalment, els anys de subvenció també poden ser fiscals (", { to: "/justificacions", label: "Justificacions" }, "). L'IVA, les sèries de factura, les nòmines, les hores i la tresoreria continuen per any natural."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["La fitxa de cada comanda té un «Historial»: qui l'ha creada i qui l'ha canviada, quan, i què ha canviat (l'estat i qualsevol altra dada, de què a què), també quan es factura, quan s'esborra l'esborrany de factura i els canvis que l'aplicació hi fa sola (descomptes, comandes de recollida). Es veu des de ", { to: "/comandes", label: "Comandes" }, " obrint una comanda; el veu l'oficina, no les sòcies. Comença a omplir-se a partir d'ara."]
    },
    {
      type: "Millores",
      modules: ["Plataforma", "Diners"],
      text: "Nou disseny de tota l'aplicació: menú lateral per seccions, capçaleres amb les accions de cada pantalla, xifres destacades, filtres en una sola barra, taules més clares i fitxes per apartats amb una barra de desar sempre visible. Les factures emeses es mostren en mode de només lectura, amb Verifactu i FACe al costat."
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Les adreces de l'aplicació ja no porten «#»: ara són com …/stats/projectes. Els enllaços antics (correus, codis QR de les etiquetes, adreces desades) continuen funcionant."
    },
    {
      type: "Novetats",
      modules: ["Plataforma"],
      text: ["Mode fosc: tria'l a ", { to: "/el-meu-compte", label: "el teu perfil" }, " (Clar, Fosc o com el sistema). Es guarda en aquest navegador."]
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["Al mòbil, el calendari d'", { to: "/dedicacio", label: "Hores dedicades" }, " mostra la suma de cada dia i, a sota, la llista del mes per dies amb el nom sencer de cada projecte. Tocant un dia, la llista hi salta; tocant una entrada, s'obre per canviar-la."]
    },
    {
      type: "Novetats",
      modules: ["Administració", "Projectes", "Logística"],
      text: ["A ", { to: "/administracio/configuracio", label: "Configuració general" }, " ara es poden canviar les opcions que fins ara només configurava qui manté el servidor: la despesa indirecta als projectes, la tresoreria, el cost/hora a la planificació, el % d'IVA deduïble, les quotes de Seguretat Social i les tarifes de les dietes i, amb logística, el descompte multientrega i l'hora límit. Les tarifes de ruta es gestionen a ", { to: "/administracio/tarifes-ruta", label: "Taules auxiliars › Tarifes de ruta" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Administració", "Integracions"],
      text: ["A ", { to: "/administracio/configuracio", label: "Configuració general" }, ", nou apartat «Integracions» amb l'adreça i la clau del directori DIR3 i del lector de PDF (les claus no es tornen a mostrar). L'«Adreça de l'aplicació» és ara la que fan servir els enllaços dels correus, els codis QR de les comandes i els pressupostos. També s'hi puja la clau del compte de servei de Google que importa els calendaris de Google com a hores. A la fitxa de cada usuària es pot posar el seu calendari iCal."]
    },
    {
      type: "Novetats",
      modules: ["Integracions", "Administració"],
      text: ["Els certificats de l'AEAT i de FACe ja es pugen i se substitueixen des de l'aplicació, amb la seva contrasenya, a ", { to: "/administracio/verifactu", label: "Verifactu i FACe" }, " i a ", { to: "/administracio/configuracio", label: "Configuració general › FACe" }, ". S'hi veu el titular, el NIF i fins quan és vàlid, amb un avís si caduca aviat o si la contrasenya no l'obre."]
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["L'oficina de logística ja pot crear rutes, canviar-ne els dies, el repartidor, les transferències i el descompte per volum, i desactivar-les, a ", { to: "/rutes", label: "Rutes i punts › Rutes" }, ". Una ruta desactivada no surt en fer comandes ni a Rutes i dies; les comandes que ja la tenen la mantenen."]
    },
    {
      type: "Novetats",
      modules: ["Administració", "Logística"],
      text: ["Les taules que només es podien canviar des de l'administrador del servidor ja són a Taules auxiliars: ", { to: "/administracio/punts-recollida", label: "Punts de recollida" }, ", ", { to: "/administracio/tipus-lliurament", label: "Tipus de lliurament" }, ", ", { to: "/administracio/poblacions", label: "Poblacions" }, " (no s'esborra una població que fan servir rutes, punts o contactes, i si se li canvia el nom també canvia als contactes que la tenen), ", { to: "/administracio/productes", label: "Productes" }, ", ", { to: "/administracio/tipus-document", label: "Tipus de document" }, ", ", { to: "/administracio/tipus-iva", label: "Tipus d'IVA" }, " i ", { to: "/administracio/tipus-activitat", label: "Tipus d'activitat" }, ". L'oficina de logística té els punts de recollida, els tipus de lliurament, les poblacions i les tarifes de ruta a «Rutes i punts › Taules de logística». A ", { to: "/rutes", label: "Rutes" }, " es pot triar quins dies porta transferències cada ruta. Els logos d'«Amb el suport de» s'afegeixen, s'ordenen i s'esborren a ", { to: "/administracio/logos", label: "Administració › Logos" }, ", i els missatges del formulari «Contacta» es llegeixen a ", { to: "/administracio/missatges", label: "Missatges" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Hores", "Administració"],
      text: ["Festius de totes (Festiu Estatal, Festiu Catalunya): les persones administradores els poden afegir, canviar i esborrar des del botó «Festiu» de ", { to: "/dedicacio", label: "Hores dedicades" }, "; la resta els veu en només lectura. Els tipus de festiu es gestionen a ", { to: "/administracio/tipus-festiu", label: "Taules auxiliars › Tipus de festiu" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Informes"],
      text: ["Nou informe ", { to: "/previsio-facturacio", label: "Previsió facturació" }, ": què cal facturar aquest mes i els propers, i què s'havia de facturar i encara no té factura, per projecte i responsable. Surt de la «Previsió fac.» de les línies d'ingrés de cada projecte."]
    },
    {
      type: "Millores",
      modules: ["Logística", "Informes"],
      text: ["Els informes ", { to: "/estadistiques-comandes", label: "de comandes" }, " i ", { to: "/estadistiques-incidencies", label: "d'incidències" }, " tenen gràfics damunt la taula dinàmica: comandes, import i quilos per dia, mes o any, ruta, sòcia, punt de recollida i tarifa; i incidències per període, per sòcia, qui les obre, quant es triga a tancar-les i les rutes amb més incidències per cada 100 comandes."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Logística redissenyada: ", { to: "/comandes", label: "comandes" }, " agrupades per ruta i per dia, la vista de cada comanda amb el seu recorregut i seguiment, ", { to: "/operacions", label: "operacions" }, " pensades per al mòbil, ", { to: "/incidencies", label: "incidències" }, " amb la conversa al costat i ", { to: "/comandes-per-facturar", label: "facturar" }, " amb el projecte del trimestre."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: [{ to: "/poblacions-rutes", label: "Poblacions i rutes" }, " es fa d'una altra manera: cada ruta amb les seves poblacions, i «Quina ruta passa per…?» per trobar les rutes d'una població."]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["L'informe ", { to: "/panell-detall-economic", label: "Ingressos i despeses" }, " comença amb gràfics: ingressos, despeses i hores per mes (o per any) amb el resultat acumulat, el resultat de cada projecte i on van les despeses. Segueixen els filtres de la pàgina (amb «Totes», l'executat amb el previst al costat)."]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["L'informe ", { to: "/panell-projectes", label: "Projectes" }, " també comença amb gràfics: el resultat previst i el real de cada projecte, les hores fetes contra les previstes i el resultat per àmbit o per qui coordina."]
    },
    {
      type: "Millores",
      modules: ["Informes", "Hores"],
      text: ["Un sol informe de ", { to: "/panell-dedicacio", label: "Dedicació" }, " en lloc de tres (Dedicació gràfic, Dedicació taula i Prev./Real): hores previstes i fetes per mes, per persona i per projecte, per tipus de dedicació i per funció, amb la taula dinàmica a sota. El cost de les hores només el veuen les persones amb accés a Projectes."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: ["El ", { to: "/novetats", label: "Registre de canvis" }, " es pot filtrar per mòdul (Projectes, Hores, Diners, Subvencions, Informes, Logística, Integracions, Administració i Plataforma), i cada canvi indica els mòduls que toca."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["El «Peu de les comandes» de ", { to: "/administracio/configuracio", label: "Configuració general" }, " ara surt al peu de cada albarà, sota les dades de l'entitat. Abans no s'imprimia enlloc."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A ", { to: "/factures-proveidor", label: "Factures" }, " de la sòcia, el subtítol diu el nom de l'entitat (deia «l'entitat») i la columna dels projectes es diu «Projecte» (deia «Ruta»)."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A l'", { to: "/estadistiques-comandes", label: "informe de comandes" }, " el total diu «caixes» (deia «bultos») i els avisos dels punts de consum diuen «línia» (deien «línea»). L'assumpte dels correus d'incidències, del resum de tasques i del formulari de contacte escrivia ESSTRAPIS amb una S de més."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: ["La taula de ", { to: "/projectes-mare", label: "Projectes mare" }, " (i la de Projectes amb l'estat «Tots») ja hi cap sencera en una pantalla de 1440 px: la columna «Estat» quedava tallada a la dreta. Els àmbits llargs ocupen dues línies."]
    }
  ]
},
{
  date: "2026.10.18",
  items: [
    {
      type: "Correccions",
      modules: ["Plataforma", "Hores", "Diners", "Logística"],
      text: ["Formats i textos: els imports de la confirmació de factura i de l'avís de pagaments pendents en format català (1.234,56 €), «d'octubre» en lloc de «de octubre», el total d'", { to: "/dedicacio", label: "Hores dedicades" }, " amb dos decimals com les files, «fa 4 dies» comptant dies de calendari, el comptador i el resum imprès del registre de jornada amb el format de la pantalla. L'avís de pagaments pendents porta el nom de l'entitat i surt un cop per sessió. Esborrar un registre de jornada i anul·lar una comanda pregunten amb botons clars."]
    },
    {
      type: "Correccions",
      modules: ["Informes", "Logística", "Hores", "Projectes"],
      text: ["L'informe ", { to: "/panell-intercooperacio", label: "Intercooperació" }, " ja no s'obre en blanc. A la fitxa de punt d'entrega, triar la població omple el codi postal, i el punt d'una altra sòcia s'obre només per consultar. Al calendari d'hores, les hores no surten de la casella del dia. Exportar sense files avisa que no hi ha dades."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["Al ", { to: "/registre-jornades", label: "registre de jornades" }, ", en desar l'entrada d'un tram nou ja no es perd el que escrius a la sortida. Una hora impossible (25:00) no es desa i surt un avís, i si un tram no es pot desar, ara ho diu."]
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Logística"],
      text: ["Els codis postals de 4 xifres (8225 en lloc de 08225), que venien d'una importació de 2024, recuperen el zero. Les fitxes de ", { to: "/contactes", label: "contactes" }, " i de punts d'entrega ja no deixen desar un codi postal d'Espanya sense les 5 xifres, i les importacions posen el zero que el full de càlcul havia tret."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A ", { to: "/comandes", label: "Comandes" }, ", les xifres de dalt (caixes, kg, import, refrigerades, dipositades…) i l'exportació «Comandes (.ods)» compten totes les comandes dels filtres, no només les 150 de la pàgina. A l'.ods, les adreces i les notes ja no surten entre cometes i la recollida porta el número i el nom del punt."]
    },
    {
      type: "Correccions",
      modules: ["Logística", "Informes"],
      text: ["L'", { to: "/estadistiques-comandes", label: "informe de comandes" }, " compta les refrigerades igual que ", { to: "/comandes", label: "Comandes" }, ": pel que diu la comanda. Una comanda de recollida que porta comandes refrigerades ja no hi surt com a normal."]
    },
    {
      type: "Correccions",
      modules: ["Informes"],
      text: ["Els informes ", { to: "/panell-detall-economic", label: "Ingressos/Despeses" }, " i ", { to: "/panell-preu-hora", label: "Preu hora" }, " ja tenen en compte la periodificació dels projectes: les xifres de cada any coincideixen amb les de la fitxa del projecte."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: ["Un projecte mare mostra les mateixes hores i resultats a la seva fitxa, a ", { to: "/projectes", label: "Projectes" }, " i a ", { to: "/projectes-mare", label: "Projectes mare" }, ": la suma dels seus fills. Les hores previstes són les previstes dels fills (abans s'hi copiaven les originals), i el que la mare tenia a si mateixa ja no compta. El total de la llista de projectes no compta les mares, perquè els seus fills ja hi són."]
    },
    {
      type: "Millores",
      modules: ["Projectes", "Diners"],
      text: ["A la fitxa del projecte, «Tresoreria del projecte» mostra el que s'ha cobrat i pagat (els documents marcats com a cobrats o pagats, com a Tresoreria), el que queda pendent i el total previst, amb el saldo de cada columna."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: [{ to: "/dedicacio-saldo", label: "Saldo hores" }, ", ", { to: "/bestretes", label: "Bestretes" }, " i ", { to: "/panell-dedicacio-real", label: "% Dedicació real" }, " compten també les hores sense projecte (per exemple les importades del calendari i encara no assignades): les hores treballades coincideixen amb les d'Hores dedicades."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A ", { to: "/operacions", label: "Operacions" }, ", quan la mateixa repartidora fa la transferència i l'entrega d'una comanda, ara surten totes dues, cadascuna el seu dia. Abans només hi sortia la transferència i el dia de l'entrega faltava."]
    },
    {
      type: "Correccions",
      modules: ["Informes", "Projectes"],
      text: ["L'informe ", { to: "/panell-projectes", label: "Projectes" }, " ja no compta dues vegades els projectes fills: els sumava sols i també dins dels totals del projecte mare. Ara els totals coincideixen amb els de la llista de projectes."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["A ", { to: "/factures-emeses", label: "Ingressos" }, " hi ha un filtre «Estat» per veure només els esborranys o només les factures emeses."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Historial a les ", { to: "/factures-emeses", label: "factures emeses" }, ", les factures rebudes, els ingressos, les despeses i els ", { to: "/pressupostos", label: "pressupostos" }, ": «Mostra l'historial», a la columna de la dreta, ensenya els estats pels quals ha passat el document (emesa, enviada, cobrada, IVA liquidat, VeriFactu, FACe, rectificada…) i cada canvi, amb qui l'ha fet i quan. Els canvis a les línies es mostren línia per línia. Enviar una factura per correu la marca com a enviada i en desa l'adreça. Només el veuen les persones amb el permís de projectes o d'administració."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["El PDF de les ", { to: "/factures-emeses", label: "factures" }, " i dels ", { to: "/pressupostos", label: "pressupostos" }, " mostra les dades de la clienta desades amb el document, encara que després s'hagi canviat la fitxa del contacte. S'ha tret l'antiga vista prèvia, que feia servir una plantilla diferent del PDF: el botó «PDF» és l'única manera de veure el document."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["Quan algú respon una ", { to: "/incidencies", label: "incidència" }, ", reben el correu l'oficina de logística i la sòcia de la comanda, però no qui ha escrit la resposta. El correu diu qui ha escrit cada resposta."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Les dates de transferència i de recollida tenen en compte tots els dies de la ruta (no només el primer) i se salten els dies tancats a «Rutes i dies». Les comandes mogudes amb «Unificar» abans d'avui recuperen l'adreça del punt d'entrega on són ara."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["El preu amb descomptes d'una comanda és el mateix a la ", { to: "/comandes", label: "llista de comandes" }, ", a la fitxa, a ", { to: "/comandes-per-facturar", label: "Facturar" }, " i a la factura. La tarifa de ruta es tria bé quan n'hi ha més d'una o la comanda es recull a qualsevol magatzem, i l'edició ràpida ja no desa una comanda sense preu."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: [{ to: "/comandes-per-facturar", label: "Facturar" }, " demana confirmació abans de crear factures i només factura les files marcades del mes que es veu. Esborrar l'esborrany també treu l'ingrés que havia afegit al projecte. El concepte de la factura porta el mes de lliurament, i les sòcies no veuen les factures en esborrany."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Una sòcia només pot anul·lar les seves comandes pendents: ja no pot tornar a «Pendent» una comanda processada o lliurada. A ", { to: "/diposits", label: "Dipòsits" }, " es veuen totes les comandes, no només les 50 primeres, i l'escàner no diposita una comanda lliurada, facturada o anul·lada."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["La «Comanda punt de consum» conserva les línies en triar la recollida. Després de l'hora límit, la comanda va al següent dia de ruta de la mateixa setmana, i el recordatori diu l'hora configurada. Si no es pot desar, es diu per què."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Desar una ruta a ", { to: "/rutes", label: "Rutes" }, " ja no n'esborra la destinació de les transferències. A ", { to: "/transferencies", label: "Transferències" }, " els comptadors de cada pestanya són bons i les transferències tenen destinació. «Unificar» punts d'entrega actualitza les dades del punt a les comandes i permet esborrar el punt duplicat; canviar el punt a l'edició ràpida també les actualitza."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["Les respostes de les ", { to: "/incidencies", label: "incidències" }, " diuen qui les ha escrit, «En procés» ja no compta com a tancada a l'informe, i els comptadors de la llista segueixen la cerca i el filtre de sòcia."]
    },
    {
      type: "Correccions",
      modules: ["Diners", "Informes"],
      text: ["Les dates dels moviments de la ", { to: "/tresoreria", label: "Tresoreria" }, " surten com 20/10/2026. A les taules dinàmiques dels informes, les capçaleres de les files desplegades arriben fins a l'última fila de valors."]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["«Exporta detall» d'", { to: "/panell-detall-economic", label: "Ingressos i despeses" }, " inclou la previsió de facturació i la previsió de pagament de cada línia del pressupost."]
    },
    {
      type: "Correccions",
      modules: ["Informes"],
      text: ["«Exporta detall» d'", { to: "/panell-detall-economic", label: "Ingressos i despeses" }, " té les columnes «iva_pct» i «iva» amb l'IVA de cada moviment, ingressos inclosos. Les columnes que abans es deien «…_vat» (i «Despeses … iva» a les exportacions de totals) ara es diuen «…_iva_no_deduible» («Despeses … IVA no deduïble»): són només l'IVA no deduïble, que és 0 si l'IVA es dedueix tot. Els totals dels projectes i la ", { to: "/tresoreria", label: "Tresoreria" }, " (pagaments i cobraments previstos i l'IVA previst) ja fan servir l'IVA de cada línia del pressupost, no el del tipus."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: ["A la fitxa del ", { to: "/projectes", label: "projecte" }, ", passar d'un projecte a un altre sense recarregar ja no arrossega la periodificació, els totals ni l'any del resum de l'anterior. Un codi que ja existeix es diu en català al costat del camp «Codi», i esborrar un projecte explica que va a la paperera."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: [{ to: "/projectes-mare", label: "Projectes mare" }, " té la mateixa taula que Projectes: clienta sota el nom, barra d'hores, resultats en color, fila de totals, filtre per àmbit i el nombre de projectes a la capçalera."]
    },
    {
      type: "Millores",
      modules: ["Projectes", "Plataforma"],
      text: "Els diàlegs de confirmació tenen els botons en català («Cancel·la», «D'acord»; en sortir amb canvis sense desar, «Continua editant» i «Surt sense desar»). «Divideix la línia» del pressupost explica què fa cada botó (×2 repeteix la línia cada mes, ÷2 reparteix l'import) i «Cancel·la» ja no queda amagat. El cost/hora de la planificació i de la jornada surt com 21,55 €."
    }
  ]
},
{
  date: "2026.10.17",
  items: [
    {
      type: "Correccions",
      modules: ["Plataforma"],
      text: "Cada pàgina només s'obre amb el permís del seu apartat del menú: qui no el té (per exemple, una sòcia de logística o una persona que només registra hores) va a la seva pàgina d'inici. En entrar, cadascú arriba a la seva pàgina, i les novetats ja no enllacen pàgines que no pot obrir."
    },
    {
      type: "Correccions",
      modules: ["Informes", "Hores"],
      text: ["El ", { to: "/panell-projectes", label: "panell de projectes" }, " ja no compta els projectes esborrats. Al ", { to: "/registre-jornades", label: "registre de jornades" }, " es marca en vermell un tram amb la sortida abans de l'entrada; ", { to: "/bestretes", label: "bestretes" }, " no ofereix crear nòmines mentre falti la jornada laboral; i la ", { to: "/previsio-facturacio", label: "previsió de facturació" }, " ja no compta «—» com una persona."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Més dates i números amb el format català: totes les dates dels calendaris (05/02/2026), la vista «Taula» de les hores (1,00 h), els documents de la fitxa del projecte, el detall per dies de bestretes i saldo d'hores, els quilos de les comandes i el nombre de contactes (1.053). Les hores del resum del projecte porten sempre dos decimals, i la previsió econòmica d'un sol any ja no diu «2026–2026»."
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Diners"],
      text: ["A la fitxa del ", { to: "/projectes", label: "projecte" }, ", «Cobraments i pagaments» torna a llistar les factures, ingressos i despeses lligats al projecte a «Moviments d'ingressos i despeses», i també els que no estan assignats a cap línia del pressupost."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Passar d'un document a un altre de tipus diferent (d'una factura a un pressupost, o tornar enrere) ja no deixa la pàgina en blanc ni mostra un altre document."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["La vista prèvia i el PDF de les ", { to: "/factures-emeses", label: "factures" }, " i dels ", { to: "/pressupostos", label: "pressupostos" }, " tornen a portar el logo de l'entitat."]
    },
    {
      type: "Correccions",
      modules: ["Logística", "Projectes"],
      text: ["La fitxa d'un ", { to: "/contactes", label: "contacte" }, " amb data d'aportació de sòcia es tornava a obrir buida: ara es veu i es pot editar."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["El PDF dels ", { to: "/pressupostos", label: "pressupostos" }, " mostra l'IRPF quan alguna línia en té, i el total el descompta com a les factures. També hi surt la data del pressupost i els preus amb format."]
    },
    {
      type: "Correccions",
      modules: ["Informes"],
      text: [{ to: "/panell-dedicacio", label: "Previsió i execució de la dedicació" }, " compta les hores previstes com el panell de projectes (dies feiners, festius i només línies amb persona), i els totals coincideixen. A la llista de projectes, el «Resultat previst» és el mateix que al panell."]
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Diversos textos corregits: «Província», «Línies», «Clients», «Sortir», «Nou projecte», «Factures FACe», dates de pagament, venciment, enviament i acceptació en minúscula, i singulars quan n'hi ha un (1 bloquejat, 1 sòcia, 1 projecte d'estructura)."
    },
    {
      type: "Correccions",
      modules: ["Plataforma"],
      text: "Més números amb el format català: les hores del calendari d'hores dedicades i del detall dels gràfics de dedicació (114,99 h), els quilos de transferències i dipòsits, els percentatges de l'IVA (97,96 %) i els imports i hores dels projectes mare."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["A ", { to: "/tresoreria", label: "tresoreria" }, ", els moviments sense data surten com a «Sense data» (abans «Invalid date»), el gràfic ja no ratlla el títol quan tots els mesos són negatius i el text de «Saldo avui» ja no comença amb «-,»."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Les factures i despeses sense línies (sobretot les importades del sistema anterior) mostren el total desat a la capçalera i a les línies, en lloc de 0,00 €. A la vista de la factura, un import de 0 surt com a 0,00 € i no com a «-»."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "A la vista de les factures i dels pressupostos, el bloc del client (o del proveïdor) ara mostra sempre el nom, també quan el document no en té les dades desades i es prenen del contacte."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "Hores dedicades, Registre jornades, Bestretes, Saldo hores, Hores anuals i Tasques tornen a obrir-se amb la teva persona triada al filtre «Persona», també després de recarregar la pàgina."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "hores dedicades" }, ", les hores registrades sense projecte ara surten al calendari i compten als totals del dia, de la setmana i del mes, com a «Sense projecte»."]
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "hores dedicades" }, " la pàgina s'obre amb el calendari (la vista «Tot» feia una pàgina molt llarga), i si no hi ha cap persona triada no es carreguen les hores de tothom: tria una persona o «Totes»."]
    },
    {
      type: "Correccions",
      modules: ["Diners", "Integracions"],
      text: "Els totals de factures, despeses, ingressos i pressupostos sumen cada línia ja arrodonida als cèntims, tal com es mostra i com s'envia a FACe. Abans la base podia diferir d'un cèntim de la suma de les línies. Els documents existents no canvien fins que es tornen a desar."
    },
    {
      type: "Correccions",
      modules: ["Administració"],
      text: ["A ", { to: "/administracio/configuracio", label: "Configuració general" }, ", ara es pot buidar un camp (per exemple un peu de factura) o tornar a deixar un compte bancari sense triar. Abans el valor antic es mantenia en desar."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["La pàgina ", { to: "/operacions", label: "Operacions" }, " s'obre molt més de pressa: només demana les comandes i transferències de les rutes de la repartidora i del dia triat, i no totes les comandes."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["En una comanda, tancar un dia a «Rutes i dies» per a una ruta ja no fa que la data surti com a no vàlida a les altres rutes. La data de lliurament que es proposa automàticament (també en importar un CSV) se salta els dies en què la ruta està tancada."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A ", { to: "/comandes", label: "comandes" }, ", si es tria «Última milla» juntament amb altres estats (Ctrl+clic), ara surten les comandes de tots, i no només les que compleixen tot alhora. La fitxa d'una comanda en un estat poc habitual (última milla, dipositada…) el mostra amb el seu nom."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "A la fitxa del projecte, la pestanya de moviments mostra sempre les targetes d'ingressos i despeses i de cobraments i pagaments, amb un avís si encara no n'hi ha cap (abans no sortien). Als projectes mare, les hores surten amb el format de la resta de l'aplicació."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "A les fases del projecte, l'avís «Imports diferents» d'una línia lligada a una factura o a un ingrés/despesa s'actualitza quan es desa el projecte. Abans només es calculava en desar el document, i si després es canviaven les línies quedava desfasat. Una diferència d'un cèntim ja no surt com a avís."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["El ", { to: "/registre-jornades", label: "registre de jornades" }, ", el saldo d'hores i les bestretes s'obren més de pressa: només demanen els festius del període que mostren, no els de tots els anys."]
    },
    {
      type: "Millores",
      modules: ["Plataforma", "Administració"],
      text: "Les llistes que gairebé no canvien (estats, tipus i àmbits de projecte, anys, tipus de dedicació, d'IVA…) es carreguen un sol cop per sessió, i les pantalles s'obren més de pressa. Si en canvies una a «Taules auxiliars», ho veus al moment; la resta d'usuàries, quan tornin a entrar o recarreguin la pàgina."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "hores dedicades" }, ", mentre es desa «Fi de l'activitat» el botó queda desactivat. Abans, si es tornava a clicar perquè tardava, es podia desar l'activitat dues vegades."]
    }
  ]
},
{
  date: "2026.10.15",
  items: [
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "hores dedicades" }, ", en fer «Continua» al comptador es perdia la Funció triada (i també el tipus de dedicació i la tasca). Ara es guarden i hi són quan el tornes a obrir."]
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Diners"],
      text: "A «Assignació de documents» (fases del projecte i tresoreria), en triar un tiquet ara es buiden la factura rebuda i la dieta, com ja passava amb els altres camps: cada línia queda lligada a un sol document."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["A les ", { to: "/factures-rebudes", label: "despeses" }, ", el botó «Cancel·lar» de «Nova Dieta» no feia res. Ara tanca la finestra i et deixa a la despesa nova."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "hores dedicades" }, ", si es tancava la finestra d'entrada d'hores clicant fora o amb Esc, ja no s'obria més fins a recarregar la pàgina: ni per afegir hores a mà, ni per aturar el comptador, ni per modificar una entrada. Ara es torna a obrir sempre. També passava amb altres finestres de l'aplicació."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A ", { to: "/dedicacio", label: "hores dedicades" }, ", en aturar el comptador («Fi de l'activitat») les hores es desaven a 0. Ara es desa el temps que ha estat en marxa."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["Algunes factures rebudes desades a finals de setembre sortien amb l'import doble a la llista de ", { to: "/factures-rebudes", label: "despeses" }, " i als informes. Ara mostren l'import correcte de les seves línies."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["A les dietes de ", { to: "/factures-rebudes", label: "despeses" }, ", els botons de cada línia (també el d'afegir-ne una de nova) quedaven fora de la pantalla. Ara les línies s'ajusten a l'amplada i els botons sempre es veuen."]
    }
  ]
},
{
  date: "2026.10.14",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Ara es pot triar el compte bancari de cada nòmina o bestreta (per defecte, el de nòmines). A ", { to: "/tresoreria", label: "Tresoreria" }, " la bestreta surt al compte triat."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A l'entrada d'", { to: "/dedicacio", label: "hores dedicades" }, ", es torna a poder triar la funció del projecte (per exemple Licitacions o Propostes) i es guarda amb les hores."]
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "La fitxa del projecte ja no es penja en guardar-la sense «Àmbit territorial» o sense «Tipus de dedicació», ni quan no es pot guardar perquè hi falta alguna dada obligatòria."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "La vista per imprimir d'una factura o d'un pressupost ja no falla quan l'entitat encara no té logo."
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A les ", { to: "/estadistiques-comandes", label: "estadístiques de comandes" }, " i d'incidències, triar «Tots» els anys amb un mes mostra aquell mes de tots els anys, en lloc de fallar o no mostrar res."]
    }
  ]
},
{
  date: "2026.10.12",
  items: [
    {
      type: "Correccions",
      modules: ["Logística"],
      text: ["A la ", { to: "/comandes", label: "llista de comandes" }, ", les caselles per seleccionar comandes tornen a marcar-se."]
    },
    {
      type: "Correccions",
      modules: ["Logística"],
      text: "El botó «Imprimeix PDF» de les comandes torna a funcionar. El PDF torna a mostrar també les caixes de les recollides i la ruta amb els punts de transferència."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Al pressupost dels projectes, les despeses d'un tipus de despesa amb 0% d'IVA (per exemple «Ma d'obra») ja no sumen un 21% d'IVA. Els tipus «Quotes», «Comissions bancàries» i «Ajustament salarial final d'any», que no tenien IVA indicat, passen a tenir un 0%; un tipus de despesa sense IVA indicat continua comptant un 21%. Els totals dels projectes afectats es recalculen sols."
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Les descàrregues de dades (botó «Exporta dades» de les taules i estadístiques, comandes, Ecologística i Contasol) ara són fulls de càlcul en format obert OpenDocument (.ods), que s'obren amb LibreOffice, OpenOffice i Microsoft Excel. Els números hi van com a números, amb tots els decimals, i ja no depenen del camp «Decimal Excel» de la usuària."
    }
  ]
},
{
  date: "2026.10.11",
  items: [
    {
      type: "Correccions",
      modules: ["Plataforma"],
      text: ["Els botons d'opció no seleccionats tornen a mostrar el text: a la fitxa d'una ", { to: "/comandes", label: "comanda" }, " (Ruta, Tipus de servei, Punt de recollida, Estat), als contactes i als filtres de tresoreria i estadístiques es veien en blanc."]
    },
    {
      type: "Millores",
      modules: ["Logística", "Administració"],
      text: ["Les pàgines ", { to: "/incidencies", label: "Incidències" }, ", ", { to: "/punts-recollida", label: "Punts de recollida" }, " i ", { to: "/administracio/usuaries", label: "Usuàries" }, " tenen un botó per exportar la llista a Excel. A Incidències i Usuàries el fitxer porta totes les files, no només la pàgina que es veu."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: ["La pàgina ", { to: "/usuaries", label: "Sòcies" }, " té un botó per exportar la llista de sòcies a Excel."]
    },
    {
      type: "Novetats",
      modules: ["Administració", "Logística"],
      text: ["Administració d'usuàries: des de la fitxa d'una usuària a ", { to: "/administracio/usuaries", label: "Usuàries" }, " es pot posar-li una contrasenya nova i, amb el permís Logística (Admin), activar o desactivar el seu descompte multientrega."]
    }
  ]
},
{
  date: "2026.10.10",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Guardar un projecte amb moltes hores dedicades, i assignar-hi una factura o una despesa, torna a ser ràpid: en els projectes més grans passa de més de 7 segons a mig segon."
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: ["Les pàgines carreguen menys dades: els projectes, les factures i les taules dinàmiques de ", { to: "/panell-projectes", label: "Projectes" }, " i ", { to: "/panell-dedicacio", label: "Dedicació" }, " s'obren més de pressa, sobretot amb connexions lentes."]
    }
  ]
},
{
  date: "2026.10.09",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Nova versió de la interfície: l'aplicació passa de Vue 2 a Vue 3 (amb les noves versions de Buefy i Bulma). Es veu igual, però és més ràpida i està al dia."
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Nou desplegament: cada entitat funciona en contenidors Docker darrere d'un servidor Caddy, i les actualitzacions es fan sense aturar el servei."
    },
    {
      type: "Correccions",
      modules: ["Administració"],
      text: "Administració d'usuàries: les noves usuàries reben el rol Authenticated per defecte i ja no cal triar-lo perquè es puguin crear."
    },
    {
      type: "Correccions",
      modules: ["Administració"],
      text: "Administració: les pantalles de Comptes bancaris i de Regions tornen a obrir-se."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "El botó + (Nou Contacte) de les factures i despeses torna a obrir sempre un contacte nou, també des d'un document ja guardat."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: "Els pressupostos tornen a guardar-se amb els seus imports (base, IVA i total); els que s'havien guardat a zero es recalculen."
    },
    {
      type: "Correccions",
      modules: ["Plataforma"],
      text: "Torna a funcionar «He oblidat la clau de pas»: rebràs el correu amb l'enllaç per canviar-la."
    },
    {
      type: "Correccions",
      modules: ["Administració"],
      text: "Només les persones administradores poden crear usuàries o canviar-ne els permisos, el rol o l'estat."
    },
    {
      type: "Novetats",
      modules: ["Plataforma"],
      text: "Nou enllaç Tiquets al menú lateral (a Altres): obre el web de tiquets, ja identificat amb el teu usuari, per comunicar errors, millores i suggeriments."
    },
    {
      type: "Correccions",
      modules: ["Projectes", "Hores"],
      text: "Les hores executades dels projectes tornen a calcular-se amb el cost/hora de cada persona i s'actualitzen en afegir, modificar o eliminar dedicacions."
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["Després de visitar ", { to: "/tresoreria", label: "Tresoreria" }, " ja es pot tornar a navegar a altres pàgines quan hi ha moviments bancaris sense projecte."]
    },
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["La columna Concepte de la llista d'", { to: "/factures-emeses", label: "ingressos" }, " i la seva exportació a Excel tornen a mostrar el concepte de cada factura."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Els projectes avisen de les línies d'ingrés o despesa sense data. A la periodificació, els seus imports surten a la fila \"Sense data\" en lloc de l'any 9999."
    }
  ]
},
{
  date: "2026.09.26",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Nova versió del servidor: l'aplicació passa de Strapi 3 a Strapi 5. Totes les entitats s'han migrat amb les seves dades; els dies següents es van corregir els detalls que van sortir."
    }
  ]
},
{
  date: "2026.07.16",
  items: [
    {
      type: "Novetats",
      modules: ["Informes", "Hores"],
      text: ["Nova taula de dedicació real amb gràfic de Gantt, que mostra les hores dedicades a projectes per persona i per setmana ", { to: "/panell-dedicacio-real", label: "% Dedicació real" }]
    }
  ]
},
{
  date: "2026.07.06",
  items: [
    {
      type: "Novetats",
      modules: ["Integracions", "Diners"],
      text: "Nova funcionalitat per a la creació de factures de proveïdores i despeses a partir de lectura automàtica de PDFs."
    }
  ]
},
{
  date: "2026.06.05",
  items: [
    {
      type: "Novetats",
      modules: ["Integracions"],
      text: "Integració amb FACe per a l'enviament automàtic de factures electròniques a l'Administració Pública."
    },
    {
      type: "Novetats",
      modules: ["Administració"],
      text: "Noves pàgines d'administració per gestionar la configuració del sistema i els paràmetres globals."
    }
  ]
},
{
  date: "2026.05.12",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Nova funcionalitat per validar moviments de tresoreria reals."
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Nova funcionalitat per exportar i importar contactes en format CSV."
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["Afegida la periodificació a la taula de ", { to: "/previsio", label: "previsió econòmica" }, "."]
    }
  ]
},
{
  date: "2026.04.22",
  items: [
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Correcció d'errors en esborrar hores planificades al gantt de projecte."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["Possibilitat de descarregar el ", { to: "/registre-jornades", label: "registre de jornades" }, " anual."]
    }
  ]
},
{
  date: "2026.04.15",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Millores en la gestió i visualització de projectes mare, amb una nova vista de llistat i una nova vista de fitxa de projecte mare."
    }
  ]
},
{
  date: "2026.02.15",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Nou assistent per passos en la creació de projectes."
    }
  ]
},
{
  date: "2026.02.09",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Possibiltat d'afegir moviments de tresoreria de saldo real per compte bancari."
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Nou càlcul de previsions a partir de les fases d'execució al resum financer de projectes. Nova columna de pressupost original."
    },
    {
      type: "Millores",
      modules: ["Projectes", "Diners"],
      text: "Millores en l'assignació de documents a projectes: Assignació semiautomàtica i millor detecció d'imports mal assignats tenint en compte documents assignats a varis projectes."
    },
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: "Assignació de justificacions a previsions."
    }
  ]
},
{
  date: "2026.02.02",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Nou logo"
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Calculs trimestrals d'IVA a tresoreria"
    }
  ]
},
{
  date: "2026.01.26",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Millores en projectes mare, per calcular i visualitzar les dades dels projectes fills."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Afegits filtres a tresoreria"
    },
    {
      type: "Millores",
      modules: ["Subvencions"],
      text: "Millores al mòdul de justificacions"
    }
  ]
},
{
  date: "2025.12.10",
  items: [
    {
      type: "Millores",
      modules: ["Hores"],
      text: "Calendari de festius del 2026 carregat."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Millores al formulari de dietes."
    }
  ]
},
{
  date: "2025.11.28",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Múltiples comptes bancaris"
    },
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: "Justificació de subvencions anual"
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Nou formulari per facilitar la introducció de dietes"
    },
    {
      type: "Millores",
      modules: ["Administració"],
      text: "No es poden esborrar persones usuàries que tenen dades associades (hores, jornades, documents…)."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "Correccions a la importació d'hores a partir de calendaris"
    }
  ]
},
{
  date: "2025.11.20",
  items: [
    {
      type: "Millores",
      modules: ["Hores"],
      text: "La importació d'hores des de calendaris ja no importa els esdeveniments que has rebutjat."
    },
    {
      type: "Millores",
      modules: ["Logística", "Integracions"],
      text: "Logística: les comandes noves prenen una forma de pagament per defecte i els descomptes de les comandes s'envien correctament a Verifactu."
    }
  ]
},
{
  date: "2025.11.03",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Nova pantalla d'", { to: "/iva", label: "IVA" }, ": suportat, repercutit, deduïble i saldo, executat i previst, i la llista de documents pendents de saldar, que es poden saldar indicant la data de pagament."]
    }
  ]
},
{
  date: "2025.10.21",
  items: [
    {
      type: "Novetats",
      modules: ["Integracions"],
      text: ["Exportació a ", { to: "/contasol", label: "Contasol" }, ": factures, proveïdors i efectes a pagar, per portar-los al programa de comptabilitat."]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: "Millores al gantt de dedicacions."
    }
  ]
},
{
  date: "2025.10.07",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Possibilitat de desactivar àmbits de projecte."
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: "Logística: notes d'entrega als punts d'entrega, visibles a les comandes."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: "En importar hores des del calendari, el tipus de dedicació es detecta pel nom de l'esdeveniment."
    }
  ]
},
{
  date: "2025.09.24",
  items: [
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: "Nou mòdul de justificacions de subvencions, amb la possibilitat de justificar les despeses d'estructura amb factures."
    }
  ]
},
{
  date: "2025.09.19",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Quan hi ha una versió nova de l'aplicació, es carrega sola o t'ho avisa, sense haver de buidar la memòria cau del navegador."
    }
  ]
},
{
  date: "2025.09.18",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Nou camp de tipus de projecte a la fitxa de projecte."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: "La importació de calendaris iCal permet importar esdeveniments recurrents."
    },
    {
      type: "Correccions",
      modules: ["Informes"],
      text: "Correcció de camps buits a la taula dinàmica d'ingressos i despeses."
    },
    {
      type: "Correccions",
      modules: ["Projectes"],
      text: "Ja no es mostren anys 9999 en projectes amb periodificació, sempre que totes les fases tinguin dates assignades."
    }
  ]
},
{
  date: "2025.09.12",
  items: [
    {
      type: "Novetats",
      modules: ["Informes"],
      text: "Possibilitat de definir vistes personalitzades a les taules dinàmiques."
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: "Logística: descompte per volum a les comandes, que se suma als de multientrega i recollida. La factura mostra la base sense descompte, el descompte i el preu final."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Les factures en PDF de més d'una pàgina repeteixen la capçalera de la taula de línies."
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: "Millores de rendiment en la visualització de dades d'ingressos i despeses i preus/hora."
    }
  ]
},
{
  date: "2025.09.02",
  items: [
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: el descompte de multientrega es calcula automàticament en desar la comanda, i es pot analitzar a l'estadística de comandes."
    }
  ]
},
{
  date: "2025.08.02",
  items: [
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Millores de rendiment en la visualització de factures amb més de 50 línies."
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: la llista de comandes carrega més ràpid."
    }
  ]
},
{
  date: "2025.07.16",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: ["Logística: comandes de ", { to: "/punts-recollida", label: "punts de recollida" }, ", amb una línia per destinatari (caixes, quilos, nom i NIF) i els totals calculats automàticament, i descompte per recollida en finca."]
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: la llista de comandes s'adapta al mòbil."
    }
  ]
},
{
  date: "2025.07.07",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Notes internes a les factures, que no surten al document, a més de les notes visibles."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Les factures en esborrany es poden editar directament."
    }
  ]
},
{
  date: "2025.06.28",
  items: [
    {
      type: "Novetats",
      modules: ["Integracions", "Diners"],
      text: "Adaptació a normativa VERIFACTU."
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Nova funcionalitat per crear factures rectificatives a partir de factures emeses."
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Factures en esborrany: es poden desar i modificar fins que es validen i s'emeten amb número."
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: totals a la llista de comandes."
    }
  ]
},
{
  date: "2025.05.21",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: "Logística: descomptes de multientrega a les comandes i noves tarifes per ruta."
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: "Logística: en entrar, avís si tens factures pendents de pagar, i data de facturació a cada comanda."
    }
  ]
},
{
  date: "2025.03.20",
  items: [
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: la fitxa dels punts d'entrega demana les dades imprescindibles (NIF, telèfon, adreça) i l'horari d'entrega en dos trams."
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: millores al PDF de les comandes."
    }
  ]
},
{
  date: "2025.03.07",
  items: [
    {
      type: "Millores",
      modules: ["Projectes", "Logística"],
      text: ["Exportació dels ", { to: "/contactes", label: "contactes" }, " i dels punts d'entrega a CSV."]
    }
  ]
},
{
  date: "2025.02.26",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["Saldo d'hores anual i saldo d'hores a avui a ", { to: "/dedicacio-saldo", label: "saldo hores" }, "."]
    }
  ]
},
{
  date: "2025.02.09",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Millores de rendiment a l'actualitzar projectes i factures."
    },
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: filtres a la llista de comandes, ara molt més ràpida amb moltes comandes."
    }
  ]
},
{
  date: "2025.01.29",
  items: [
    {
      type: "Millores",
      modules: ["Logística"],
      text: "Logística: notes dels contactes visibles a les comandes."
    }
  ]
},
{
  date: "2024.11.26",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["Es permet modificar la distribució setmanal d'hores treballades a les jornades de ", { to: "/jornada", label: "persones." }]
    }
  ]
},
{
  date: "2024.09.19",
  items: [
    {
      type: "Correccions",
      modules: ["Diners"],
      text: ["Correcció dels saldos d'inici d'any per anys que no son l'actual a la ", { to: "/tresoreria", label: "taula de tresoreria." }]
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["Incorporació del camp 'projecte mare' a la taula dinàmica ", { to: "/panell-detall-economic", label: "d'ingressos i despeses." }]
    }
  ]
},
{
  date: "2024.10.07",
  items: [
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["Millora en la velocitat de càrrega del calendari de ", { to: "/dedicacio", label: "dedicacions." }]
    }
  ]
},
{
  date: "2024.10.07",
  items: [
    {
      type: "Millores",
      modules: ["Informes", "Diners"],
      text: ["Filtre múltiple d'estats de projectes a ", { to: "/panell-detall-economic", label: "Detall d'ingressos i despeses" }, ", ", { to: "/tresoreria", label: "Tresoreria" }, " i ", { to: "/previsio", label: "Previsió Econòmica" }, "."]
    }
  ]
},
{
  date: "2024.09.06",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Es permet l'entrada d'hores dedicades a projectes des del registre de jornades."
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Nous camps de tipus de contacte, import aportació i data de seguiment a la fitxa de contacte."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: "Petites correccions a la vista mòbil d'entrada d'hores dedicades."
    }
  ]
},
{
  date: "2024.06.28",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: ["Canvi de nom, a partir d'ara: ", { tag: "b", text: "ESS" }, "TRAPIS"]
    }
  ]
},
{
  date: "2024.06.11",
  items: [
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["Nou camp d'", { tag: "b", text: "Hores previstes avui" }, " a la ", { to: "/panell-dedicacio", label: "taula dinámica de dedicació" }, "."]
    }
  ]
},
{
  date: "2024.06.06",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Possibilitat de triar a quins estats de projecte es poden assignar hores, no només a actius."
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["Camp subvencionable a ", { to: "/panell-detall-economic", label: "taula dinàmica d'ingressos i despeses." }]
    },
    {
      type: "Millores",
      modules: ["Subvencions"],
      text: ["Nous camps al ", { to: "/subvencions", label: "llistat de subvencions." }]
    }
  ]
},
{
  date: "2024.05.31",
  items: [
    {
      type: "Millores",
      modules: ["Hores"],
      text: "Millores en la importació d'hores des de calendaris .ics amb claudàtors."
    }
  ]
},
{
  date: "2024.05.30",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: ["Filtres a la taula de ", { to: "/contactes", label: "contactes" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: "Nous camps per a subvencions a la fitxa de projecte: Número d'expedient, Entitat líder i Agrupada."
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Data de previsió de cobrament a factures i ingressos"
    }
  ]
},
{
  date: "2024.05.27",
  items: [
    {
      type: "Novetats",
      modules: ["Informes"],
      text: ["Nou mòdul (experimental) per al càlcul del ", { to: "/panell-preu-hora", label: "preu/hora" }, " dels serveis."]
    }
  ]
},
{
  date: "2024.05.15",
  items: [
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["Possibilitat de visualització de ", { to: "/tresoreria", label: "tresoreria" }, " per anys."]
    }
  ]
},
{
  date: "2024.05.06",
  items: [
    {
      type: "Correccions",
      modules: ["Informes"],
      text: ["Corregits colors de les ", { to: "/panell-dedicacio", label: "gràfiques de dedicació" }, ", que en alguns casos no corresponia amb la llegenda."]
    }
  ]
},
{
  date: "2024.04.30",
  items: [
    {
      type: "Novetats",
      modules: ["Administració", "Subvencions"],
      text: 'Camp "CCC" a l\'organització. Camp "NAF" (número d\'afiliació a la SS) a les persones. Camp "Despeses indirectes" a la secció de subvencions dels projectes.'
    },
    {
      type: "Novetats",
      modules: ["Logística"],
      text: "Check múltiple de canvi de'stat al mòdul de comandes i logística. Algunes correccions i millores."
    }
  ]
},
{
  date: "2024.04.18",
  items: [
    {
      type: "Novetats",
      modules: ["Logística"],
      text: "Nou mòdul de comandes i logística."
    }
  ]
},
{
  date: "2024.04.16",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Previsions de tresoreria d'IVA amb prorata."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["Totals per dia a ", { to: "/registre-jornades", label: "registre de jornades" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Els ingressos i despeses es guarden amb la seva corresponent prorrata d'IVA al saldar-se."
    }
  ]
},
{
  date: "2024.03.27",
  items: [
    {
      type: "Millores",
      modules: ["Hores"],
      text: ["Generació de PDFs de ", { to: "/registre-jornades", label: "registre de jornades" }, " per mesos."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["Filtre de cobrat/pagat a ", { to: "/factures-emeses", label: "ingressos" }, " i ", { to: "/factures-rebudes", label: "despeses" }, "."]
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Subtotals per fases al detall de projectes."
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["Filtre de projectes actius i tancats al ", { to: "/panell-detall-economic", label: "detall d'ingressos i despeses" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: "Afegida data de justificació als projectes subvencionables."
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: "Solucionat error amb l'importació de calendaris .ics"
    }
  ]
},
{
  date: "2024.03.21",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Enviament de factures de clientes per correu electrònic."
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Funcionalitat per saldar l'IVA amb prorrata a ", { to: "/tresoreria", label: "tresoreria" }, "."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: ["Camp de número de factura de proveïdora al llistat de ", { to: "/factures-rebudes", label: "despeses" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["Generació de PDFs de ", { to: "/registre-jornades", label: "registre de jornades" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Es permet definir un calendari (en format .ical) per a tota l'organització per tal d'importar automàticament dedicacions, a part de tenir calendaris per persona com fins ara."
    }
  ]
},
{
  date: "2024.01.10",
  items: [
    {
      type: "Novetats",
      modules: ["Plataforma"],
      text: "Nova secció de registre de canvis (aquesta)."
    },
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: ["El mòdul de ", { to: "/justificacions", label: "justificacions" }, " es pot consultar també en funció de les hores previstes, a més a més de les reals."]
    },
    {
      type: "Correccions",
      modules: ["Hores"],
      text: ["A les ", { to: "/jornada", label: "jornades de persones" }, ", s'agafa l'últim dia del més com a data final en nous períodes."]
    }
  ]
},
{
  date: "2023.12.20",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Integració automàtica amb calendaris iCal: les hores dels esdeveniments es poden importar com a dedicació sense haver de pujar el fitxer."
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: ["Filtres a la taula dinàmica ", { to: "/panell-detall-economic", label: "d'ingressos i despeses" }, "."]
    }
  ]
},
{
  date: "2023.11.23",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Projectes d'estructura, per recollir les despeses i hores que no són d'un projecte concret."
    },
    {
      type: "Millores",
      modules: ["Hores", "Projectes"],
      text: "Resum de la càrrega de feina diària a les dedicacions, i cerca exacta de projectes."
    }
  ]
},
{
  date: "2023.10.09",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "La fitxa de projecte mostra els documents assignats, amb enllaç a cadascun."
    }
  ]
},
{
  date: "2023.09.22",
  items: [
    {
      type: "Novetats",
      modules: ["Informes"],
      text: ["Resum de ", { to: "/previsio", label: "previsió econòmica" }, " dels projectes."]
    }
  ]
},
{
  date: "2023.07.24",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Periodificació de projectes: els ingressos i despeses es reparteixen entre els anys que dura el projecte, tant els reals com els previstos."
    }
  ]
},
{
  date: "2023.07.06",
  items: [
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Pressupostos amb productes, i dades bàsiques del client a la fitxa de projecte."
    }
  ]
},
{
  date: "2023.06.16",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Gestió de productes a les factures i pressupostos emesos."
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Generació de les factures en PDF des de l'aplicació, amb el logo de l'entitat i el peu de factura o de pressupost."
    }
  ]
},
{
  date: "2023.06.08",
  items: [
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Totals per any als projectes i data estimada dels documents."
    }
  ]
},
{
  date: "2023.05.23",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Cost real per persona i any."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: "Descàrrega de les hores a Excel amb totals, i la dedicació ja no es mostra en dies festius."
    }
  ]
},
{
  date: "2023.05.16",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: ["Nou ", { to: "/registre-jornades", label: "registre de jornades" }, ": entrada i sortida de cada dia de feina."]
    }
  ]
},
{
  date: "2023.03.01",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Dietes amb retenció d'IRPF."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Exportació de les factures rebudes a CSV amb les línies, i persona usuària vinculada als contactes."
    }
  ]
},
{
  date: "2023.02.07",
  items: [
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Les nòmines i els seus pagaments surten a tresoreria."
    }
  ]
},
{
  date: "2023.01.24",
  items: [
    {
      type: "Millores",
      modules: ["Projectes", "Plataforma"],
      text: "Els càlculs dels projectes es fan en segon pla: desar un projecte o un document és molt més ràpid."
    }
  ]
},
{
  date: "2023.01.16",
  items: [
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Creació de totes les nòmines del mes d'un sol cop, amb els camps calculats protegits."
    }
  ]
},
{
  date: "2022.12.19",
  items: [
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: ["Llista de ", { to: "/subvencions", label: "subvencions" }, " i camps de subvencionable i documents a la fitxa de projecte."]
    },
    {
      type: "Millores",
      modules: ["Hores", "Informes"],
      text: "Les dedicacions es vinculen al calendari, i el detall d'ingressos i despeses es pot exportar a Excel per any."
    }
  ]
},
{
  date: "2022.11.14",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Documents en PDF, i filtre per trimestre a les llistes."
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Taula dinàmica de tresoreria amb l'estat de pagament."
    }
  ]
},
{
  date: "2022.10.19",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Anotacions manuals a ", { to: "/tresoreria", label: "tresoreria" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Adjunts als projectes, i botó «Desa i surt»."
    }
  ]
},
{
  date: "2022.09.26",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Dietes, i pujada de fitxers als documents (factures, ingressos i despeses)."
    },
    {
      type: "Novetats",
      modules: ["Projectes", "Subvencions"],
      text: "Import subvencionable i valors per defecte als projectes nous."
    }
  ]
},
{
  date: "2022.09.05",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Fases d'execució amb dates, separades del pressupost original."
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Exportacions a Excel amb més camps i amb el format de decimals que triï cada persona."
    }
  ]
},
{
  date: "2022.07.26",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes", "Informes"],
      text: ["Preu per hora dels projectes, i hores al detall d'", { to: "/panell-detall-economic", label: "ingressos i despeses" }, "."]
    },
    {
      type: "Millores",
      modules: ["Diners"],
      text: "Exportació a Excel de la llista d'ingressos i despeses."
    }
  ]
},
{
  date: "2022.07.18",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Importació d'hores des de calendaris iCal."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: "Tipus d'hores a les dedicacions previstes, i festius de diversos dies d'un sol cop."
    }
  ]
},
{
  date: "2022.06.08",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Es guarden les fases del pressupost original per comparar-les amb l'execució."
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Un document es pot repartir entre diverses línies de projecte, i avís per correu a les persones implicades en una tasca."
    }
  ]
},
{
  date: "2022.05.24",
  items: [
    {
      type: "Novetats",
      modules: ["Informes"],
      text: ["Taula dinàmica de detall d'", { to: "/panell-detall-economic", label: "ingressos i despeses" }, "."]
    },
    {
      type: "Millores",
      modules: ["Hores", "Plataforma"],
      text: "Dedicació setmanal amb totals per setmana, i avís abans de sortir d'un formulari amb canvis sense desar."
    }
  ]
},
{
  date: "2022.05.10",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Tresoreria anual, tenint en compte les factures rectificatives."
    }
  ]
},
{
  date: "2022.04.05",
  items: [
    {
      type: "Novetats",
      modules: ["Subvencions"],
      text: ["Mòdul de ", { to: "/justificacions", label: "justificacions" }, " de projectes, per hores i per quantitat, amb exportació a CSV."]
    },
    {
      type: "Novetats",
      modules: ["Diners", "Projectes"],
      text: "Factures i pressupostos en català i castellà, i noves tasques assignades a una persona i una activitat."
    }
  ]
},
{
  date: "2022.03.29",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: ["Gestió de ", { to: "/tasques", label: "tasques" }, " dels projectes, amb llista de comprovació i imatges."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Liquidació de l'IVA a tresoreria."
    }
  ]
},
{
  date: "2022.03.17",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: [{ to: "/pressupostos", label: "Pressupostos" }, " dels projectes."]
    }
  ]
},
{
  date: "2022.03.09",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Projectes mare, i documents assignats a diversos projectes."
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Camp de territori als projectes."
    }
  ]
},
{
  date: "2022.03.01",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Nòmines i pagaments de nòmines a ", { to: "/bestretes", label: "salaris" }, "."]
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: "Resum d'hores i de la feina feta avui."
    }
  ]
},
{
  date: "2022.02.16",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Ingressos rebuts i despeses de projecte, a més de les factures."
    },
    {
      type: "Millores",
      modules: ["Informes"],
      text: "Tipus de dedicació a la taula dinàmica d'hores, i resultats dels projectes tenint en compte els documents no assignats."
    }
  ]
},
{
  date: "2022.02.02",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: [{ to: "/jornada", label: "Jornades" }, " de les persones i resum anual d'hores, ajustat a les hores diàries de cada jornada."]
    },
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Festius generals i personals, visibles al gantt de dedicacions."
    }
  ]
},
{
  date: "2022.01.27",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Factures dels projectes: ", { to: "/factures-emeses", label: "emeses" }, " i ", { to: "/factures-rebudes", label: "rebudes" }, "."]
    },
    {
      type: "Novetats",
      modules: ["Diners"],
      text: "Salaris i cotitzacions de cada persona, per calcular el cost per hora."
    }
  ]
},
{
  date: "2022.01.10",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Gantt de dedicacions per persona."
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Millores de rendiment en la càrrega de projectes."
    }
  ]
},
{
  date: "2021.11.27",
  items: [
    {
      type: "Novetats",
      modules: ["Hores"],
      text: "Comptador de temps per registrar les hores mentre treballes."
    }
  ]
},
{
  date: "2021.11.23",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Gestió dels tipus d'activitat, i repartiment del pressupost."
    },
    {
      type: "Millores",
      modules: ["Projectes"],
      text: "Filtres per àmbit."
    }
  ]
},
{
  date: "2021.11.03",
  items: [
    {
      type: "Millores",
      modules: ["Diners", "Projectes"],
      text: "Exportació a Excel de la tresoreria i dels projectes."
    }
  ]
},
{
  date: "2021.10.26",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Nou gantt de projecte, amb subfases i hores previstes a les fases."
    },
    {
      type: "Millores",
      modules: ["Hores"],
      text: "Cost per hora a partir de les dedicacions diàries."
    }
  ]
},
{
  date: "2021.10.07",
  items: [
    {
      type: "Novetats",
      modules: ["Diners"],
      text: ["Control de ", { to: "/tresoreria", label: "tresoreria" }, " a partir de les fases dels projectes."]
    },
    {
      type: "Novetats",
      modules: ["Plataforma"],
      text: [{ to: "/documentacio", label: "Documentació" }, " d'ajuda dins l'aplicació."]
    }
  ]
},
{
  date: "2021.09.25",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Ingressos i despeses a les fases del projecte."
    },
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "L'aplicació avisa quan hi ha una versió nova."
    }
  ]
},
{
  date: "2021.09.13",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Fases de projecte, amb gantt i cost de les hores."
    }
  ]
},
{
  date: "2021.07.05",
  items: [
    {
      type: "Millores",
      modules: ["Plataforma"],
      text: "Exportació a CSV, i hores amb decimals amb coma."
    }
  ]
},
{
  date: "2021.06.09",
  items: [
    {
      type: "Novetats",
      modules: ["Informes"],
      text: "Taula dinàmica de projectes per any, i despeses indirectes."
    },
    {
      type: "Novetats",
      modules: ["Projectes"],
      text: "Contactes i intercooperació."
    }
  ]
},
{
  date: "2021.06.01",
  items: [
    {
      type: "Novetats",
      modules: ["Diners", "Projectes"],
      text: "Factures, amb peu de factura configurable, i estats de projecte."
    }
  ]
},
{
  date: "2021.05.21",
  items: [
    {
      type: "Novetats",
      modules: ["Projectes", "Hores"],
      text: "Primera versió: projectes, hores dedicades i quadres de comandament de projectes."
    }
  ]
}
      ]

export default CHANGELOG
