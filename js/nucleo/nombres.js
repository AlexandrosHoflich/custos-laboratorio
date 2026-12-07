// nombres.js — v0.17 (P-22, P-09): diccionarios para la detección por puntaje. Módulo puro, sin datos de casos.
// 1) Nombres de pila y apellidos frecuentes en Colombia e Hispanoamérica (listas públicas de nombres comunes):
//    suben el puntaje de un candidato («¿parece nombre de persona?»).
// 2) Palabras del ICBF, de entidades y de lugares que NUNCA son persona (cargos, dependencias, municipios grandes,
//    departamentos, términos jurídicos): se suman a la lista NOT_NAME de detect.js y bajan el ruido de la revisión.
// Todo se compara sin tildes y en minúscula (norm de detect.js).

export const GIVEN = new Set(`
adriana alba alejandra alejandro alexander alexandra alexis alfonso alfredo alicia alirio alison allison alvaro amalia amanda amparo ana anderson andrea andres angel angela angelica angie angy anibal antonella antonia antonio aracely ariana ariel arley armando arnulfo arturo astrid aura aurora axel
beatriz belen benjamin bernardo betty blanca brahian brandon brayan breiner briana brigitte bryan
camila camilo candelaria carina carla carlos carmen carmenza carolina catalina cecilia celia cesar cindy clara claudia clemencia consuelo cristian cristina cristobal
dahiana daira damaris damian dana daniel daniela danilo dario david dayana deisy delia derly diana diego dilan dolly dora doris duvan dylan
edgar edilberto edinson edison eduardo edwin elena eliana elias elizabeth elkin elsa elvia emanuel emilia emiliano emilio emily emma emmanuel enrique erika ernesto esneider esperanza estefania esteban estela eugenia evelyn ezequiel
fabian fabio fanny federico felipe fernanda fernando flor francisco franklin freddy fredy
gabriel gabriela genaro gerardo german gilberto gina giovanni gisela gladys gloria gonzalo graciela greys guadalupe guillermo gustavo
harold hector heidy helena henry hernan hernando hilda hugo
ignacio ingrid irene isaac isabel isabella isaias isidro ismael ivan ivon ivonne
jacobo jaime jairo james jason javier jazmin jefferson jenifer jennifer jeronimo jerson jesica jessica jesus jhoan jhon jhonatan jhony jimena joan joaquin johan johana johanna johanna john johnatan jonatan jonathan jorge jose josefa josefina josue juan juana juanita julian juliana julieta julio justo
karen karina karol katalina katerine katherine kathe keila kelly kendry kevin
laura leidy leandro leonardo leonel leidi lia libardo lida liliana lina lisandro lizeth lorena lorenzo lucas lucia luciana lucy luis luisa luz
magdalena maicol manuel manuela marcela marcelo marco marcos margarita maria mariana mariela marisol marleny marlon marta martha martin mateo matias mauricio maximiliano mayerli mayra melany melissa mercedes michael michel miguel milena miriam mirian misael monica
nancy natalia nataly nelson nestor nicolas nidia nohora norma nubia
octavio olga omar orlando oscar osvaldo
pablo paola patricia paula paulina pedro piedad pilar
rafael ramiro ramon raquel raul rebeca reinaldo ricardo roberto rocio rodrigo rogelio rosa rosalba rosario rosmery ruben ruth
salome samuel sandra santiago sara sebastian sergio sharon shirley silvia simon sofia sonia stefany stella steven susana
tatiana teresa tomas
ubaldo
valentina valeria valery vanessa veronica vicente victor victoria viviana
wilmer william wilson
ximena
yamile yaneth yeferson yeimi yenny yesica yessica yina yolanda yuliana yuli yurani yuri
zoraida
`.split(/\s+/).filter(Boolean));

export const SURN = new Set(`
acevedo acosta agudelo aguilar aguirre alarcon alvarado alvarez amaya angulo arango araujo arboleda arias arenas avila ayala
baquero barbosa barrera barrios bautista becerra beltran benavides bermudez bernal betancourt blanco bohorquez bolivar bonilla borja bravo buitrago burbano bustos
caballero cabrera cadena caicedo calderon camacho camargo campo campos cano cardenas cardona carmona carrillo casas castaneda castano castellanos castillo castro ceballos cepeda chaparro chavez cifuentes contreras cordoba correa cortes cruz cuellar cuervo
daza delgado diaz duarte duque duran
echeverry escobar espinosa espitia estrada
fajardo fernandez figueroa florez forero franco fuentes
gaitan galeano galindo gallego gallo galvis gamboa garcia garzon gaviria gil giraldo gomez gonzalez gordillo granados guerrero guevara gutierrez guzman
henao hernandez herrera hincapie hoyos huertas hurtado
ibarra isaza
jaramillo jimenez joya
lara leal leon londono lopez lozano lugo luna
machado macias madrid manrique marin marquez martinez medina mejia melo mendez mendoza mesa molina montano montenegro montero montoya mora morales moreno mosquera munoz murillo
narvaez navarro nieto nino novoa nunez
ocampo ochoa ortega ortiz osorio ospina otalora
pacheco padilla palacio palacios pardo paredes parra patino pena penagos perdomo perez pineda pinilla pinto pinzon plata polania porras posada prada prieto puentes pulido
quintero quiroga quintana
ramirez ramos rangel rendon restrepo reyes rico rincon rios rivas rivera robayo rodriguez rojas romero rosales rosero rubio ruiz
saavedra salamanca salazar salcedo salgado sanabria sanchez sandoval santamaria santana santos sarmiento serna serrano sierra silva solano sosa soto suarez
tamayo tapias tellez torres trujillo
ulloa urbano uribe urrego
valbuena valderrama valencia valero vallejo vanegas vargas vasquez vega velandia velasquez velez vergara villa villalba villamil villamizar villegas
zambrano zapata zuluaga
`.split(/\s+/).filter(Boolean));

// Palabras que nunca son persona (P-09): cargos y dependencias del ICBF, entidades, términos de formatos y jurídicos,
// departamentos y municipios grandes. Se suman a NOT_NAME. No incluir apellidos comunes que también son lugares (p. ej. «Soto»).
export const NEVER = new Set(`
amazonas antioquia arauca atlantico boyaca caqueta casanare cauca choco guainia guaviare huila guajira narino putumayo quindio risaralda tolima vaupes vichada
cali barranquilla cucuta bucaramanga ibague manizales pasto neiva monteria valledupar popayan tunja sincelejo riohacha quibdo yopal mocoa arauca fusagasuga facatativa zipaquira chia funza cajica sibate tocancipa sogamoso duitama tulua itagui envigado malambo
centro zonal coordinacion coordinador coordinadora subdireccion subdirector direccion regional seccional dependencia grupo equipo defensoria comisaria
restablecimiento verificacion apertura fallo seguimiento prorroga reintegro adoptabilidad homologacion revision competencia
juzgado tribunal fiscalia medicina legal registraduria notaria personeria procuraduria contraloria defensoria policia ejercito
sisben eps ips eps capresoca famisanar sanitas sura salud compensar coomeva cafesalud medimas
icbf sim pard nna rup cie cubo hcb hi cdi fami
formato formatos anexo anexos acta actas informe informes concepto conceptos plan pli pai caracterizacion valoracion sociofamiliar psicosocial nutricional
expediente historia sociofamiliar socio familiar red vincular apoyo vinculos vincular busqueda
derechos garantia garantias proteccion integral superior interes
`.split(/\s+/).filter(Boolean));
// v0.17.1 (11f, P-45): palabras que la ronda 1 encontró codificadas como persona (palabras comunes, programas, instituciones, lugares,
// rótulos de parentesco). Guardia de privacidad: ninguna que sea nombre o apellido del diccionario entra a la lista.
for (const w of `nada bien segundo custodia preescolar platin caivas cavif capivi manual operativo descriptor beneficiario beneficiaria
hno hna hnos hnas sres progenitores acudientes meta venezuela ecuador peru panama chile argentina mexico brasil espana venezolano venezolana
extranjero extranjera adopcion agencia anamnesis genograma ecomapa apgar sesion terapeutica diligencia testigo convivencia regulacion`.split(/\s+/).filter(Boolean)) if (!GIVEN.has(w) && !SURN.has(w)) NEVER.add(w);
// v0.17.2 (12d, P-56): palabras que la ronda 2 encontró codificadas como persona por el barrido final (rótulos de acta, preposiciones,
// verbos, pruebas, grados, términos clínicos). Misma guardia: ninguna que sea nombre o apellido del diccionario.
for (const w of `preguntado preguntada contestado contestada contesto pregunta respuesta nota notas cumplase notifiquese comuniquese publiquese
solicitando solicito solicitud varios varias declaracion declaraciones moderado moderada leve severo severa grave distrital distrito sexo genero edad
cuida para ante bajo cabe desde hacia mediante segun sobre tras durante dias dia mes meses ano anos semana semanas hora horas
oficina cupos cupo grado transicion jardin prejardin primero tercero cuarto quinto sexto septimo octavo noveno decimo once
diagnostico trastorno ansiedad depresion epilepsia asma retardo autismo hiperactividad deficit atencion cognitiva cognitivo
firma firmas recibido recibe entrega entregado anexa anexo adjunto adjuntos asunto referencia ref cordialmente atentamente
masculino femenino hombre mujer otro sin dato`.split(/\s+/).filter(Boolean)) if (!GIVEN.has(w) && !SURN.has(w)) NEVER.add(w);
