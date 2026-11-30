/**
 * @file Vocabulário do domínio: opções disponíveis e nomes apresentados.
 *
 * Os dados guardam códigos (ex.: área de estudo 7, género "F"); este módulo define o nome de cada código
 * e as listas de opções usadas pelos filtros, pelos gráficos e pelo endereço da página.
 * Não depende de nenhum outro módulo do site.
 */

/** Métricas que o mapa pode representar. */
export const METRICS = [
    { value: "sent", label: "Students sent" },
    { value: "received", label: "Students received" },
    { value: "balance", label: "Balance (received − sent)" }
];

/** Anos presentes nos dados (2019–2023). */
export const YEARS = d3.range( 2019, 2024 );

/** Meses de início da mobilidade (1 = janeiro, …, 12 = dezembro). */
export const MONTHS = d3.range( 1, 13 );
/** Nome abreviado de cada mês (índice = número do mês), para os eixos. */
export const MONTH_SHORT = [ "", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" ];
/** Nome completo de cada mês (índice = número do mês), para as tooltips. */
export const MONTH_NAMES = [ "", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December" ];

/**
 * Trimestres (1 = janeiro a março, …, 4 = outubro a dezembro), usados na evolução temporal.
 * Não existem nos dados: derivam do mês (ver `quarterOf`).
 */
export const QUARTERS = [ 1, 2, 3, 4 ];

/**
 * Devolve o trimestre de um mês.
 *
 * @param {number} month - Mês (1–12).
 * @returns {number} Trimestre (1–4), ex.: `quarterOf( 9 )` → 3.
 */
export function quarterOf( month ) {
    return Math.ceil( month / 3 );
}

/**
 * Intervalo de idades dos dados: idades individuais de 18 a 59 e uma última classe "60+",
 * representada pelo valor 60 (ver `parseRegionRow` em query/load.js).
 */
export const AGE_RANGE = [ 18, 60 ];
/** Todas as idades, de 18 a 60 (60 = "60 ou mais"). */
export const AGES = d3.range( AGE_RANGE[0], AGE_RANGE[1] + 1 );

/**
 * Devolve o nome de uma idade.
 *
 * @param {number} age - Idade (18–60).
 * @returns {string} A idade em texto; a última idade é "60+".
 */
export function ageLabel( age ) {
    return age === AGE_RANGE[1] ? `${age}+` : `${age}`;
}

/**
 * Filtros de caixas de seleção.
 *
 * Cada filtro tem:
 * - `key`: nome do campo no estado partilhado (state/store.js) e nas linhas dos dados;
 * - `title`: título na barra lateral;
 * - `note` (opcional): nota mostrada por baixo do filtro;
 * - `options`: opções, cada uma com `value` (código nos dados), `label` (nome) e, opcionalmente,
 *   `short` (nome abreviado para gráficos com pouco espaço).
 *
 * O valor `null` representa um valor desconhecido ("NA" no ficheiro).
 * Os códigos da área de estudo seguem a ISCED-F (codes_field_of_education.csv) e os do nível de ensino
 * a ISCED (codes_education_level.csv).
 */
export const FILTERS = [
    {
        key: "field",
        title: "Field of education",
        options: [
            { value: 1, label: "Education" },
            { value: 2, label: "Arts and humanities", short: "Arts & humanities" },
            { value: 3, label: "Social sciences, journalism and information", short: "Social sciences" },
            { value: 4, label: "Business, administration and law", short: "Business & law" },
            { value: 5, label: "Natural sciences, mathematics and statistics", short: "Natural sciences" },
            { value: 6, label: "Information and Communication Technologies", short: "ICT" },
            { value: 7, label: "Engineering, manufacturing and construction", short: "Engineering" },
            { value: 8, label: "Agriculture, forestry, fisheries and veterinary", short: "Agriculture" },
            { value: 9, label: "Health and welfare", short: "Health & welfare" },
            { value: 10, label: "Services" }
        ]
    },
    {
        key: "educationLevel",
        title: "Education level",
        options: [
            { value: 5, label: "Short-cycle tertiary", short: "Short-cycle" },
            { value: 6, label: "Bachelor's or equivalent", short: "Bachelor's" },
            { value: 7, label: "Master's or equivalent", short: "Master's" },
            { value: 8, label: "Doctoral or equivalent", short: "Doctoral" },
            { value: 9, label: "Not elsewhere classified", short: "Not classified" }
        ]
    },
    {
        key: "gender",
        title: "Gender",
        options: [
            { value: "F", label: "Female" },
            { value: "M", label: "Male" },
            { value: null, label: "Not specified" }
        ]
    },
    {
        key: "fewerOpportunities",
        title: "Fewer opportunities",
        note: "Each country uses its own criteria, so compare countries with care.",
        options: [
            { value: "Yes", label: "Yes" },
            { value: "No", label: "No" },
            { value: null, label: "Unknown" }
        ]
    }
];

/**
 * Devolve os filtros iniciais (sem restrições): todos os anos, todas as idades e todas as opções selecionadas.
 * Cada chamada cria listas novas, que podem ser alteradas sem efeitos noutros objetos.
 *
 * @returns {Object} `{ years, ages, field, educationLevel, gender, fewerOpportunities }`.
 */
export function initialFilters() {
    let filters = { years: [ YEARS[0], YEARS[YEARS.length - 1] ], ages: [ ...AGE_RANGE ] };
    FILTERS.forEach( filter => {
        filters[filter.key] = filter.options.map( option => option.value );
    } );
    return filters;
}

/**
 * Devolve os filtros sem nenhuma opção selecionada (com os quais nenhum estudante passa).
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 * @returns {Object[]} Os filtros vazios (elementos de `FILTERS`).
 */
export function emptyFilters( currentState ) {
    return FILTERS.filter( filter => currentState[filter.key].length === 0 );
}
