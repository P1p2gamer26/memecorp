// Contenido de las rutas. Fuente: puerta/tabla_rutas.md (solo datos marcados [V1], y [P] en "qué llevar").
// Si cambia la tabla, cambia este archivo. Nada de esto lo escribe un modelo.

const FP = (id) => `https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=${id}`;

export const NORMAS = {
  L1098: { nombre: 'Ley 1098 de 2006', url: FP(22106) },
  L2126: { nombre: 'Ley 2126 de 2021', url: FP(168066) },
  L294: { nombre: 'Ley 294 de 1996', url: FP(5387) },
  L820: { nombre: 'Ley 820 de 2003', url: FP(8738) },
  CGP: { nombre: 'Código General del Proceso (Ley 1564 de 2012)', url: FP(48425) },
  L2220: { nombre: 'Ley 2220 de 2022', url: FP(188766) },
  L1801: { nombre: 'Ley 1801 de 2016', url: FP(80538) },
  L497: { nombre: 'Ley 497 de 1999', url: 'https://sidn.ramajudicial.gov.co/SIDN/NORMATIVA/TEXTOS_COMPLETOS/7_LEYES/LEYES%201999/Ley%20497%20de%201999.pdf' },
  CRC3128: { nombre: 'Resolución CRC 3128 de 2011', url: 'https://normograma.crcom.gov.co/crc/compilacion/docs/resolucion_crc_3128_2011.htm' },
};

export const LINEAS = {
  123: { numero: '123', para: 'Emergencias y Policía' },
  155: { numero: '155', para: 'Orientación por violencia contra la mujer, gratis, 24 horas' },
  141: { numero: '141', para: 'Protección de niñas, niños y adolescentes (ICBF), 24 horas' },
  106: { numero: '106', para: 'Apoyo en salud mental, gratis, 24 horas' },
  122: { numero: '122', para: 'Fiscalía General de la Nación' },
  165: { numero: '165', para: 'Antisecuestro y antiextorsión' },
};

// Las puertas del reto. "sede" dice qué directorio público se consulta.
export const PUERTAS = {
  comisaria: { nombre: 'Comisaría de Familia', sede: 'comisarias', atiende: 'Violencia en la familia y cuota de alimentos.', color: '#8C2F5B' },
  inspeccion: { nombre: 'Inspección de Policía', sede: 'inspecciones', atiende: 'Ruido, humo y otros problemas de convivencia con vecinos.', color: '#1F6B4F' },
  conciliacion: { nombre: 'Centro de conciliación', sede: 'conciliacion', atiende: 'Acuerdos entre dos partes. A veces es obligatorio pasar por aquí antes de demandar.', color: '#B4540A' },
  equidad: { nombre: 'Conciliador en equidad o juez de paz', sede: 'casas', atiende: 'Conflictos del barrio que ambas partes quieren resolver por las buenas.', color: '#5B3FA0' },
  juez: { nombre: 'Juez', sede: null, atiende: 'Devolución de un inmueble arrendado y cobro de deudas con documento firmado.', color: '#0943B5' },
  policia: { nombre: 'Policía o Fiscalía', sede: null, atiende: 'Denuncia por el robo del celular.', color: '#2B3A55' },
  superfinanciera: { nombre: 'Superintendencia Financiera', sede: null, atiende: 'Quejas contra bancos y otras entidades que vigila.', color: '#2B3A55' },
  persona: { nombre: 'Una persona que te oriente', sede: 'casas', atiende: 'Casos que esta herramienta no puede resolver con certeza.', color: '#2B3A55' },
};
export const PUERTAS_DEL_RETO = ['comisaria', 'inspeccion', 'conciliacion', 'equidad', 'juez'];

const EQUIDAD = {
  puerta: 'equidad',
  texto: 'Si la otra persona también quiere arreglar, pueden ir juntos a un conciliador en equidad, que es gratis, o a un juez de paz.',
  normas: [['L2220', 'art. 8'], ['L497', 'art. 9']],
};

export const RUTAS = {
  alimentos_ordinario: {
    puerta: 'comisaria',
    autoridad: 'Comisaría de Familia o Defensoría de Familia',
    titulo: 'Cuota de alimentos',
    remite: false,
    porque: 'La Comisaría o la Defensoría de Familia cita a una audiencia de conciliación para acordar la cuota. Si la otra persona no va, o no hay acuerdo, puede fijar una cuota provisional.',
    normas: [['L1098', 'art. 111, núm. 2']],
    pasos: ['Pide que citen a audiencia para fijar o cobrar la cuota.', 'Si no sabes dónde vive la otra persona, dilo: la autoridad hace un informe y lo envía al juez de familia.', 'Guarda copia del acta o de la constancia que te entreguen.'],
    llevar: ['Tu documento de identidad', 'Registro civil de tus hijos', 'Datos de contacto o de trabajo de la otra persona, si los tienes', 'Pruebas de sus ingresos, si las tienes'],
    noHace: 'Esta herramienta no calcula el valor de la cuota.',
  },
  violencia_intrafamiliar: {
    puerta: 'comisaria',
    autoridad: 'Comisaría de Familia',
    titulo: 'Violencia en la familia',
    remite: true,
    porque: 'La Comisaría de Familia atiende la violencia física, psicológica, sexual, patrimonial o económica dentro de la familia. Puede ordenar medidas para protegerte.',
    normas: [['L2126', 'art. 5'], ['L294', 'arts. 5, 9 y 11']],
    pasos: ['Si estás en peligro ahora, llama al 123.', 'Ve a la Comisaría de Familia y pide una medida de protección. La puede pedir la persona agredida.', 'Si necesitas hablar antes con alguien, la línea 155 orienta gratis todo el día.'],
    llevar: ['Tu documento de identidad, si lo tienes a mano', 'Nombre y datos de quien te agrede', 'Mensajes, fotos o denuncias anteriores, si las tienes'],
    lineas: ['123', '155'],
    noHace: 'Puedes ir aunque no tengas pruebas a la mano.',
  },
  arriendo_restitucion: {
    puerta: 'juez',
    autoridad: 'Juez civil municipal',
    titulo: 'Problema de arriendo',
    remite: true,
    porque: 'Solo un juez puede ordenar que se devuelva un inmueble arrendado. Nadie puede sacar a otra persona por su cuenta, ni cambiando chapas ni cortando servicios.',
    normas: [['L820', 'art. 22, núm. 1'], ['CGP', 'arts. 17, 18, 26 (núm. 6) y 384'], ['L2220', 'art. 68']],
    pasos: ['Reúne el contrato y los recibos.', 'Habla con un consultorio jurídico o un abogado: te dice qué juez es y cómo presentar el caso.', 'Para pedir la devolución del inmueble no te exigen conciliar antes.'],
    llevar: ['Contrato de arriendo, si está por escrito', 'Recibos de pago o la lista de meses que se deben', 'Mensajes o cartas entre las dos partes'],
    noHace: 'Esta herramienta no calcula plazos ni aumentos del arriendo. Si el monto es alto, puede ser un juez civil del circuito.',
  },
  convivencia_inspector: {
    puerta: 'inspeccion',
    autoridad: 'Inspección de Policía',
    titulo: 'Convivencia con vecinos',
    remite: false,
    porque: 'El inspector de Policía conoce los comportamientos que afectan la convivencia, como el ruido, y puede citar a las partes para que lleguen a un acuerdo.',
    normas: [['L1801', 'art. 33 (núm. 1) y art. 206']],
    pasos: ['Anota fechas, horas y qué pasó.', 'Presenta la queja en la Inspección de Policía de tu zona.', 'Si el problema está pasando en este momento, llama al 123.'],
    llevar: ['Tu documento de identidad', 'Dirección donde ocurre el problema', 'Fechas y horas', 'Videos, audios o testigos, si los tienes'],
    alternativa: EQUIDAD,
  },
  convivencia_policia_en_sitio: {
    puerta: 'policia',
    autoridad: 'Policía, en el sitio',
    titulo: 'Problema de convivencia en curso',
    remite: false,
    porque: 'Mientras el problema está ocurriendo, los policías que llegan pueden atenderlo ahí mismo, con un trámite que se llama proceso verbal inmediato.',
    normas: [['L1801', 'art. 222']],
    pasos: ['Cuéntales a los policías qué está pasando y desde cuándo.', 'Si no han llegado, llama al 123.', 'Si vuelve a pasar otro día, la puerta es la Inspección de Policía.'],
    llevar: ['Tu documento de identidad', 'Videos o audios de lo que ocurre, si es seguro grabar'],
    lineas: ['123'],
  },
  deuda_ejecutiva: {
    puerta: 'juez',
    autoridad: 'Juez civil municipal',
    titulo: 'Deuda con documento firmado',
    remite: true,
    porque: 'Cuando quien debe firmó un documento claro, con una suma y una fecha que ya pasó, el juez puede ordenar el pago en un proceso ejecutivo. Para ese proceso no te exigen conciliar antes.',
    normas: [['CGP', 'arts. 17, 18 y 422'], ['L2220', 'art. 68']],
    pasos: ['Guarda el documento original.', 'Pide a un consultorio jurídico o a un abogado que lo revise y confirme que sirve para cobrar.', 'Con esa revisión se presenta la demanda ante el juez.'],
    llevar: ['El documento firmado, en original', 'Comprobantes de lo que ya te pagaron', 'Mensajes donde cobraste'],
    noHace: 'Esta herramienta no dice si tu documento sirve como prueba. Si el monto es muy alto, puede ser un juez civil del circuito.',
  },
  deuda_declarativa: {
    puerta: 'conciliacion',
    autoridad: 'Centro de conciliación',
    titulo: 'Deuda sin documento firmado',
    remite: true,
    porque: 'Si no hay un documento firmado por quien debe, primero se intenta un acuerdo ante un conciliador. La ley lo pide antes de ir al juez en este tipo de casos.',
    normas: [['L2220', 'arts. 67 y 68']],
    pasos: ['Solicita la audiencia en un centro de conciliación. En los consultorios jurídicos de universidades es gratis.', 'Si llegan a un acuerdo, queda escrito en un acta.', 'Si no hay acuerdo, pide la constancia: la necesitas para ir al juez.'],
    llevar: ['Tu documento de identidad', 'Mensajes, transferencias o testigos que muestren el préstamo', 'Dirección o teléfono de quien te debe'],
    alternativa: EQUIDAD,
  },
  deuda_entidad_vigilada: {
    puerta: 'superfinanciera',
    autoridad: 'Superintendencia Financiera',
    titulo: 'Problema con un banco',
    remite: true,
    porque: 'La Superintendencia Financiera recibe quejas contra los bancos y demás entidades que vigila. En una queja no ordena que te devuelvan plata ni que te indemnicen: eso lo decide un juez.',
    normas: [],
    fuente: { nombre: 'Superintendencia Financiera de Colombia', url: 'https://www.superfinanciera.gov.co' },
    pasos: ['Reclama primero ante el banco y guarda el número del reclamo.', 'Presenta la queja ante la Superintendencia Financiera.', 'Si lo que quieres es recuperar dinero, habla con un consultorio jurídico.'],
    llevar: ['Soportes de pago o extractos', 'Número y respuesta del reclamo ante el banco', 'Tu documento de identidad'],
  },
  hurto_celular: {
    puerta: 'policia',
    autoridad: 'Policía o Fiscalía',
    titulo: 'Robo de celular',
    remite: false,
    porque: 'La denuncia se pone ante la Policía o la Fiscalía. Aparte, tu operador debe bloquear el equipo cuando lo reportas, sin pedirte la denuncia.',
    normas: [['CRC3128', 'arts. 3.22, 3.23 y 10']],
    pasos: ['Llama a tu operador y pide bloquear el celular. Guarda el código que te den.', 'Pon la denuncia por internet en ADenunciar, en un CAI o en la Fiscalía.', 'Guarda el número de la denuncia.'],
    llevar: ['Tu documento de identidad', 'Lugar, fecha y hora del robo', 'Número IMEI del celular, si lo tienes'],
    enlace: { nombre: 'Abrir ADenunciar', url: 'https://www.policia.gov.co/sistema-nacional-denuncia-virtual-adenunciar' },
    noHace: 'Reportar el robo al operador no reemplaza la denuncia.',
  },
  remitir_persona: {
    puerta: 'persona',
    autoridad: 'Una persona que te oriente',
    titulo: 'Necesitas hablar con una persona',
    remite: true,
    porque: 'Con lo que contaste no podemos decirte con certeza a qué autoridad ir. Es mejor que lo revise una persona, para que no pierdas el viaje.',
    normas: [],
    pasos: ['Busca la Casa de Justicia o el consultorio jurídico más cercano. La orientación es gratis.', 'También puedes llamar a la Defensoría del Pueblo: 01 8000 914 814.', 'Cuéntales lo mismo que escribiste aquí.'],
    llevar: ['Tu documento de identidad', 'Todos los papeles o mensajes que tengas sobre el problema'],
  },
};

export const PREGUNTAS = {
  tema: {
    texto: 'No estamos seguros de haberte entendido. ¿A cuál de estos se parece más?',
    opciones: [['familia', 'Alguien de mi familia o mi pareja me hace daño'], ['hijos', 'No aportan para mis hijos'], ['arriendo', 'Un arriendo'], ['vecinos', 'Vecinos o ruido'], ['deuda', 'Me deben plata'], ['celular', 'Me robaron el celular'], ['otro', 'Ninguno']],
  },
  seguridad: {
    texto: '¿Ha habido golpes, amenazas o sientes miedo de esa persona?',
    ayuda: 'Preguntamos por tu seguridad. Si la respuesta es sí, la puerta cambia.',
    opciones: [['si', 'Sí'], ['no', 'No'], ['nose', 'Prefiero no decir']],
  },
  ahora: {
    texto: '¿Está pasando en este momento?',
    opciones: [['si', 'Sí, ahora mismo'], ['no', 'No, ya pasó o pasa seguido']],
  },
  lesion: {
    texto: '¿Te hirieron o sigues en peligro?',
    opciones: [['si', 'Sí'], ['no', 'No']],
  },
  documento: {
    texto: '¿Quien te debe firmó algún documento?',
    ayuda: 'Por ejemplo un pagaré, una letra de cambio o un contrato.',
    opciones: [['si', 'Sí, hay un documento firmado'], ['no', 'No, solo mensajes o de palabra'], ['nose', 'No sé si sirve']],
  },
};
