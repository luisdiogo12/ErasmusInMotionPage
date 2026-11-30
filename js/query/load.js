/**
 * @file Carregamento dos ficheiros de dados e conversão das linhas.
 */

/**
 * Caminhos dos ficheiros de dados, relativos à página HTML (website/), e não a este módulo.
 *
 * @property {string} countries - Fronteiras dos países (NUTS0, TopoJSON).
 * @property {string} mapContext - Países fora dos dados, desenhados tracejados à volta do mapa
 *     (GeoJSON gerado pelo notebook 06_mapContext).
 * @property {string} regions - Mobilidades agregadas por região NUTS3 (CSV).
 * @property {string} regionShapes - Fronteiras das regiões NUTS3 (TopoJSON).
 */
const FILES = {
    countries: "data/NUTS_RG_20M_2021_4326_LEVL_0.topojson",
    mapContext: "data/CNTR_RG_20M_2020_4326_context.geojson",
    regions: "data/erasmus_HE_final_reducted.csv",
    regionShapes: "data/NUTS_RG_20M_2021_4326_LEVL_3.topojson"
};

/**
 * Carrega as fronteiras dos países.
 *
 * @returns {Promise<Object>} A topologia (TopoJSON) dos países.
 */
export function loadExploreData() {
    return d3.json( FILES.countries );
}

/**
 * Carrega os países que não fazem parte dos dados, desenhados tracejados à volta do mapa.
 *
 * @returns {Promise<Object>} Uma FeatureCollection (GeoJSON).
 */
export function loadMapContext() {
    return d3.json( FILES.mapContext );
}

/**
 * Extrai o nome de cada país da topologia (propriedades `NUTS_ID` e `NAME_ENGL`).
 *
 * @param {Object} topology - Topologia dos países (de `loadExploreData`).
 * @returns {Map<string, string>} Código do país → nome, ex.: "PT" → "Portugal".
 */
export function countryNamesOf( topology ) {
    let geometries = Object.values( topology.objects )[0].geometries;
    return new Map( geometries.map( g => [ g.properties.NUTS_ID, g.properties.NAME_ENGL ] ) );
}

/**
 * Carrega apenas as mobilidades (erasmus_HE_final_reducted.csv), já convertidas por `parseRegionRow`.
 * Usado pela página Introdução, que não precisa das fronteiras das regiões.
 *
 * @returns {Promise<Object[]>} As linhas convertidas.
 */
export function loadMobilityRows() {
    return d3.csv( FILES.regions, parseRegionRow );
}

/**
 * Converte uma linha de erasmus_HE_final_reducted.csv (todos os valores chegam como texto).
 *
 * - O ano vem com 2 dígitos ("19") e é convertido para 4 (2019).
 * - "NA" é convertido em `null` (valor desconhecido).
 * - A idade vem de 1 em 1 ("18" a "59") e "60+" para 60 ou mais; "60+" é guardado como 60
 *   (ver `ageLabel` em domain/options.js).
 * - A duração da mobilidade não é carregada, porque nenhum gráfico a usa (poupa memória).
 * Os nomes dos campos são os usados pelos filtros (query/filtering.js).
 *
 * @param {Object} row - Linha do CSV, com os valores em texto.
 * @returns {{ year: number, month: number, orig: string, dest: string, participants: number,
 *     gender: string|null, age: number, educationLevel: number, field: number,
 *     fewerOpportunities: string|null }} A linha convertida; `orig` e `dest` são códigos NUTS3
 *     (ex.: "PT170"), cujas 2 primeiras letras são o país; `month` é o mês de início (1–12).
 */
export function parseRegionRow( row ) {
    return {
        year: 2000 + Number( row["Mobility Start Year"] ),
        month: Number( row["Mobility Start Month"] ),
        orig: row.orig_NUTS,
        dest: row.dest_NUTS,
        participants: Number( row["Actual Participants"] ),
        gender: row["Participant Gender"] === "NA" ? null : row["Participant Gender"],
        age: row["Participant Age"] === "60+" ? 60 : Number( row["Participant Age"] ),
        educationLevel: Number( row["Education Level"] ),
        field: Number( row["Field of Education (broad)"] ),
        fewerOpportunities: row["Fewer Opportunities"] === "NA" ? null : row["Fewer Opportunities"]
    };
}

/**
 * Carrega os dados das regiões: as mobilidades (CSV) e as fronteiras das regiões NUTS3.
 * Das fronteiras obtêm-se as formas (GeoJSON, via `topojson.feature`) e os nomes das regiões.
 * Chamado uma vez pela página Explorar, que depois partilha o resultado com as vistas.
 *
 * @returns {Promise<{ rows: Object[], regionShapes: Object[], regionNames: Map<string, string> }>}
 *     As linhas convertidas, as formas das regiões e o nome de cada região (ex.: "PT170" → "Área Metropolitana de Lisboa").
 */
export function loadRegionData() {
    return Promise.all( [
        loadMobilityRows(),
        d3.json( FILES.regionShapes )
    ] ).then( ( [ rows, topology ] ) => {
        let regionShapes = topojson.feature( topology, Object.values( topology.objects )[0] ).features;
        let regionNames = new Map( regionShapes.map( r => [ r.properties.NUTS_ID, r.properties.NAME_LATN ] ) );
        return { rows, regionShapes, regionNames };
    } );
}
