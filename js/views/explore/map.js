/**
 * @file Vista: mapa coroplético da Europa.
 *
 * Cada país é colorido segundo a métrica escolhida (escalas de encoding/colors.js):
 * - `sent`: vermelhos, mais escuros com mais estudantes enviados;
 * - `received`: azuis, mais escuros com mais estudantes recebidos;
 * - `balance` (recebidos − enviados): divergente, azul para quem recebe mais e vermelho para quem envia mais.
 * Os valores usam apenas os estudantes que cumprem os filtros. A tooltip mostra o nome e o valor;
 * clicar seleciona o país; o duplo clique mostra as regiões NUTS3 do país, com escala própria,
 * com os restantes países a cinzento como contexto. Dentro de um país, clicar numa região seleciona-a.
 *
 * Mapa de fluxos (caixa "Show flows", só no mapa da Europa e com um país selecionado): cada país é colorido
 * com os estudantes trocados com o país selecionado.
 * - `sent`: o país selecionado a vermelho e os destinos em azuis (estudantes que receberam dele);
 * - `received`: o país selecionado a azul e as origens em vermelhos (estudantes que lhe enviaram);
 * - `balance`: o país selecionado a cinzento-escuro e os parceiros com o saldo do ponto de vista do parceiro
 *   (recebido do país selecionado − enviado para ele).
 *
 * Outros elementos:
 * - países fora dos dados, tracejados e sem interação, recortados pelos limites do SVG e excluídos do enquadramento;
 * - territórios ultramarinos do país em foco (ex.: Açores e Madeira) em caixas numa coluna à direita;
 * - clique numa zona vazia (mar, países tracejados ou de contexto): sobe um nível (`goUpOneLevel`);
 * - destaque a laranja do local sob o rato na tabela do painel de detalhes (`highlightOnMap`);
 * - legenda da escala de cor.
 *
 * A vista não conhece as outras vistas: as interações chamam ações (state/actions.js).
 */

import { drawColorLegend } from "../../components/colorLegend.js";
import { METRICS } from "../../domain/options.js";
import { COLORS, colorScaleFor } from "../../encoding/colors.js";
import { formatNumber, formatSigned } from "../../encoding/format.js";
import { balanceOf, totalsBy, valuesByPlace } from "../../query/aggregate.js";
import { applyFilters, rowsOfPlace } from "../../query/filtering.js";
import { backToEurope, enterCountry, goUpOneLevel, selectCountry, selectRegion, setFlows } from "../../state/actions.js";
import { state } from "../../state/store.js";

/** Tamanho do sistema de coordenadas do SVG (`viewBox`); o CSS ajusta-o ao contentor. */
const MAP_WIDTH = 900;
const MAP_HEIGHT = 700;

/** Nome do objeto dos países na topologia. */
const GEO_OBJECT = "NUTS_RG_20M_2021_4326";

/** Cor dos países ou regiões sem estudantes com os filtros atuais. */
const NO_DATA_COLOR = "#e5e7eb";

/** Cor dos países de contexto quando o mapa mostra as regiões de um país (mais clara do que `NO_DATA_COLOR`). */
const CONTEXT_COLOR = "#f3f4f6";

/**
 * Padrão tracejado dos países fora dos dados: riscas diagonais cinzentas sobre branco
 * (cinzento, para não competir visualmente com os países com dados).
 * `id` é usado como preenchimento (`fill = "url(#map_hatch)"`), também na legenda.
 */
const HATCH = {
    id: "map_hatch",
    size: 6,
    background: "#ffffff",
    line: "#b6bcc6"
};

/** Dica acrescentada às tooltips dos países. */
const ZOOM_HINT = "Double-click to see its regions";

/** Texto após o valor nas tooltips, por métrica. */
const METRIC_TEXT = {
    sent: "students sent",
    received: "students received",
    balance: "balance (received − sent)"
};

/**
 * Configuração do mapa de fluxos por métrica:
 * - `partnerScale`: escala usada nos parceiros (cor oposta à do país selecionado);
 * - `selectedColor`: cor fixa do país selecionado;
 * - `legend( name )`: título da legenda; `tooltip( partner, value, name )`: tooltip de cada parceiro.
 */
const FLOWS = {
    sent: {
        partnerScale: "received",
        selectedColor: COLORS.sent,
        legend: name => `Students sent by ${name}, per destination`,
        tooltip: ( partner, value, name ) => `${partner}: ${formatNumber( value )} students from ${name}`
    },
    received: {
        partnerScale: "sent",
        selectedColor: COLORS.received,
        legend: name => `Students received by ${name}, per origin`,
        tooltip: ( partner, value, name ) => `${partner}: ${formatNumber( value )} students to ${name}`
    },
    balance: {
        partnerScale: "balance",
        selectedColor: COLORS.all,
        legend: name => `Balance of each country with ${name} (received − sent)`,
        tooltip: ( partner, value, name ) => `${partner}: ${formatSigned( value )} with ${name} (received from it − sent to it)`
    }
};

/**
 * Área enquadrada no mapa da Europa: de 12° O a 44° E e de 34° N a 71° N, definida por pontos de 4 em 4 graus
 * ao longo dos limites sul e norte. Sem esta área, o enquadramento incluiria territórios distantes
 * (ex.: Guiana Francesa). São usados vários pontos, e não só os cantos, porque na projeção os paralelos são curvos
 * e o sul (Grécia, Chipre) ficaria cortado.
 */
const EUROPE_EXTENT = {
    type: "MultiPoint",
    coordinates: d3.range( -12, 45, 4 ).flatMap( lon => [ [ lon, 34 ], [ lon, 71 ] ] )
};

/**
 * Territórios distantes do território continental do seu país, desenhados em caixas próprias no mapa do país.
 * `code` é o prefixo NUTS das suas regiões (ex.: as 7 regiões das Canárias começam por "ES70"); `name` é o nome
 * na caixa. Lista obtida a partir das regiões NUTS3 a mais de 900 km do centro do país (excluindo Troms og Finnmark,
 * na Noruega, que é continental).
 */
const OVERSEAS = [
    { code: "FRY1", name: "Guadeloupe" },
    { code: "FRY2", name: "Martinique" },
    { code: "FRY3", name: "Guyane" },
    { code: "FRY4", name: "La Réunion" },
    { code: "FRY5", name: "Mayotte" },
    { code: "ES70", name: "Canarias" },
    { code: "PT20", name: "Açores" },
    { code: "PT30", name: "Madeira" },
    { code: "NO0B2", name: "Svalbard" },
    { code: "NO0B1", name: "Jan Mayen" }
];

/**
 * Dimensões das caixas dos territórios, em unidades do `viewBox` (900 × 700):
 * - `width`: largura da coluna de caixas; `maxHeight`: altura máxima de cada caixa;
 * - `gap`: espaço entre caixas e entre a coluna e o território continental;
 * - `labelHeight`: espaço para o nome; `padding`: margem interior;
 * - `edge`: margem até ao limite do SVG, para o contorno das caixas não ser cortado.
 */
const INSET = {
    width: 200,
    maxHeight: 160,
    gap: 10,
    labelHeight: 22,
    padding: 8,
    edge: 1
};

// Referências guardadas em drawMap e usadas em updateMap: projeção e gerador de caminhos (reenquadrados ao entrar
// e sair de um país), elementos e camadas do SVG, controlos, caixas dos territórios do país em foco (calculadas em
// fitProjection), nomes dos países, linhas de mobilidade e formas das regiões NUTS3
let projection;
let path;
let countryPaths;
let contextPaths;
let insetLayer;
let regionLayer;
let insets = [];
let backButton;
let flowsToggle;
let legendBox;
let countryNames;
let mapRows;
let regionShapes;

/**
 * Cria o mapa: SVG, padrão tracejado, camadas, países, controlos e legenda; as cores são aplicadas por `updateMap`.
 *
 * @param {d3.Selection} container - Contentor do mapa (ex.: `d3.select( "#map" )`).
 * @param {Object} topology - Topologia dos países (TopoJSON).
 * @param {Object} context - Países fora dos dados (GeoJSON, de `loadMapContext`).
 * @param {Object[]} rows - Linhas de mobilidade (de `parseRegionRow`).
 * @param {Object[]} shapes - Formas das regiões NUTS3 (de `loadRegionData`).
 */
export function drawMap( container, topology, context, rows, shapes ) {
    mapRows = rows;
    regionShapes = shapes;

    // TopoJSON → GeoJSON (uma feature por país); topojson-client é carregado globalmente em explore.html
    let countries = topojson.feature( topology, topology.objects[GEO_OBJECT] );
    countryNames = new Map( countries.features.map( f => [ f.properties.NUTS_ID, f.properties.NAME_ENGL ] ) );

    // Projeção azimutal de áreas iguais (preserva as áreas relativas), centrada na Europa.
    // O enquadramento é definido em fitProjection; clipExtent recorta o que fica fora do SVG
    projection = d3.geoAzimuthalEqualArea()
        .rotate( [ -15, -52 ] )
        .clipExtent( [ [ 0, 0 ], [ MAP_WIDTH, MAP_HEIGHT ] ] );

    path = d3.geoPath().projection( projection );

    let svg = container
        .append( "svg" )
            .attr( "viewBox", [ 0, 0, MAP_WIDTH, MAP_HEIGHT ] );

    drawHatchPattern( svg );

    // Fundo invisível que recebe os cliques em zonas vazias (mar e países tracejados, sem pointer-events)
    svg.append( "rect" )
        .attr( "class", "map_background" )
        .attr( "width", MAP_WIDTH )
        .attr( "height", MAP_HEIGHT )
        .on( "click", onEmptyClick );

    // Camadas, de baixo para cima: países tracejados, países com dados, caixas dos territórios e regiões.
    // As regiões cobrem o país em foco e as caixas cobrem os países de contexto, mas não as regiões.
    // Os tracejados ficam por baixo porque o ficheiro de contexto inclui a Sérvia com o Kosovo:
    // assim só fica visível o Kosovo, que não faz parte dos dados
    let contextLayer = svg.append( "g" )
        .attr( "class", "map_context" );

    let countryLayer = svg.append( "g" )
        .attr( "class", "map_countries" );

    insetLayer = svg.append( "g" )
        .attr( "class", "map_insets" );

    regionLayer = svg.append( "g" )
        .attr( "class", "map_regions" );

    // Um path por país; a geometria e as cores são definidas em updateMap
    countryPaths = countryLayer.selectAll( "path" )
        .data( countries.features )
        .join( "path" )
            .attr( "class", "map_country" )
            .on( "click", onCountryClick );

    // Países tracejados: sem interação (pointer-events: none em map.css)
    contextPaths = contextLayer.selectAll( "path" )
        .data( context.features )
        .join( "path" )
            .attr( "class", "map_context_country" )
            .attr( "fill", `url(#${HATCH.id})` );

    // Tooltip nativa (<title>), preenchida em updateMap
    countryPaths.append( "title" );

    // Botão "Back to Europe", visível apenas dentro de um país
    backButton = container.append( "button" )
        .attr( "class", "button map_back" )
        .attr( "type", "button" )
        .text( "← Back to Europe" )
        .on( "click", backToEurope );

    // Caixa "Show flows" (estado atualizado em updateFlowsToggle)
    flowsToggle = container.append( "label" )
        .attr( "class", "map_flows" );

    flowsToggle.append( "input" )
        .attr( "type", "checkbox" )
        .on( "change", event => {
            setFlows( event.target.checked );
        } );

    flowsToggle.append( "span" )
        .text( "Show flows" );

    // Legenda, preenchida em updateMap
    legendBox = container.append( "div" )
        .attr( "class", "map_legend" );

    updateMap( state );
}

/**
 * Cria o padrão tracejado (ver `HATCH`): um quadrado branco com uma risca, repetido e rodado 45°.
 *
 * @param {d3.Selection} svg - SVG do mapa.
 */
function drawHatchPattern( svg ) {
    let pattern = svg.append( "defs" )
        .append( "pattern" )
            .attr( "id", HATCH.id )
            .attr( "patternUnits", "userSpaceOnUse" )
            .attr( "width", HATCH.size )
            .attr( "height", HATCH.size )
            .attr( "patternTransform", "rotate(45)" );

    pattern.append( "rect" )
        .attr( "width", HATCH.size )
        .attr( "height", HATCH.size )
        .attr( "fill", HATCH.background );

    pattern.append( "line" )
        .attr( "x1", 0 )
        .attr( "y1", 0 )
        .attr( "x2", 0 )
        .attr( "y2", HATCH.size )
        .attr( "stroke", HATCH.line )
        .attr( "stroke-width", 1.5 );
}

/**
 * Trata o clique num país, usando `event.detail` (número de cliques consecutivos):
 * - 2.º clique de um duplo clique: entra no país;
 * - clique simples no mapa da Europa: seleciona o país (ou anula a seleção);
 * - clique simples num país de contexto (mapa de um país): equivale a um clique numa zona vazia.
 * Não se usa o evento "dblclick" porque o browser emite antes dois cliques simples, que selecionariam
 * e anulariam a seleção.
 *
 * @param {MouseEvent} event - Evento de clique.
 * @param {Object} d - Feature do país.
 */
function onCountryClick( event, d ) {
    let code = d.properties.NUTS_ID;
    if ( event.detail === 2 ) {
        enterCountry( code );
        return;
    }
    if ( event.detail !== 1 ) {
        return;
    }
    if ( state.focus === null ) {
        selectCountry( code );
    } else {
        goUpOneLevel();
    }
}

/**
 * Trata o clique numa zona vazia: sobe um nível (`goUpOneLevel`). Só o 1.º clique conta,
 * para um duplo clique não subir dois níveis.
 *
 * @param {MouseEvent} event - Evento de clique.
 */
function onEmptyClick( event ) {
    if ( event.detail === 1 ) {
        goUpOneLevel();
    }
}

/**
 * Trata o clique numa região: seleciona-a (ou anula a seleção). O 2.º clique de um duplo clique é ignorado.
 *
 * @param {MouseEvent} event - Evento de clique.
 * @param {Object} d - Feature da região.
 */
function onRegionClick( event, d ) {
    if ( event.detail !== 1 ) {
        return;
    }
    selectRegion( d.properties.NUTS_ID );
}

/**
 * Trata o clique numa caixa de território (fora das regiões, que têm o seu próprio clique):
 * se o território tiver uma só região, seleciona-a; senão (ex.: Canárias) equivale a um clique numa zona vazia.
 *
 * @param {MouseEvent} event - Evento de clique.
 * @param {Object} d - Caixa do território (ver `insetsOf`).
 */
function onInsetClick( event, d ) {
    if ( event.detail !== 1 ) {
        return;
    }
    if ( d.codes.size === 1 ) {
        selectRegion( [ ...d.codes ][0] );
    } else {
        goUpOneLevel();
    }
}

/**
 * Devolve as regiões NUTS3 de um país.
 *
 * @param {string} focus - Código do país (ex.: "PT").
 * @returns {Object[]} Features das regiões.
 */
function regionsOf( focus ) {
    return regionShapes.filter( r => r.properties.CNTR_CODE === focus );
}

/**
 * Enquadra a projeção na Europa ou no território continental do país em foco e redesenha os países.
 * Num país com territórios distantes, o território continental ocupa o SVG exceto a coluna das caixas.
 *
 * @param {string|null} focus - Código do país em foco, ou `null` para a Europa.
 */
function fitProjection( focus ) {
    insets = focus === null ? [] : insetsOf( focus );

    if ( focus === null ) {
        projection.fitSize( [ MAP_WIDTH, MAP_HEIGHT ], EUROPE_EXTENT );
    } else {
        let mainland = regionsOf( focus ).filter( region => insetOf( region ) === undefined );
        let width = insets.length > 0 ? MAP_WIDTH - INSET.width - INSET.edge - INSET.gap : MAP_WIDTH;
        projection.fitExtent( [ [ 0, 0 ], [ width, MAP_HEIGHT ] ], { type: "FeatureCollection", features: mainland } );
    }
    countryPaths.attr( "d", path );
    contextPaths.attr( "d", path );

    drawInsetFrames();
}

/**
 * Calcula as caixas dos territórios de um país, empilhadas na coluna da direita com a mesma altura
 * (até `INSET.maxHeight`). Cada caixa tem uma projeção própria, centrada e ajustada ao território
 * (as caixas não partilham a mesma escala).
 *
 * @param {string} focus - Código do país.
 * @returns {{ name: string, codes: Set<string>, box: Object, path: Function }[]} Nome, códigos das regiões,
 *     retângulo `{ x, y, width, height }` e gerador de caminhos de cada caixa.
 */
function insetsOf( focus ) {
    let territories = OVERSEAS
        .filter( territory => territory.code.startsWith( focus ) )
        .map( territory => ( {
            name: territory.name,
            regions: regionsOf( focus ).filter( r => r.properties.NUTS_ID.startsWith( territory.code ) )
        } ) )
        .filter( territory => territory.regions.length > 0 );

    let count = territories.length;
    let height = Math.min( INSET.maxHeight, ( MAP_HEIGHT - 2 * INSET.edge - ( count - 1 ) * INSET.gap ) / count );
    let x = MAP_WIDTH - INSET.width - INSET.edge;

    return territories.map( ( territory, i ) => {
        let box = { x: x, y: INSET.edge + i * ( height + INSET.gap ), width: INSET.width, height: height };
        let shapes = { type: "FeatureCollection", features: territory.regions };

        // Projeção centrada no território, deixando espaço para o nome no topo da caixa
        let [ lon, lat ] = d3.geoCentroid( shapes );
        let insetProjection = d3.geoAzimuthalEqualArea()
            .rotate( [ -lon, -lat ] )
            .fitExtent( [
                [ box.x + INSET.padding, box.y + INSET.labelHeight ],
                [ box.x + box.width - INSET.padding, box.y + box.height - INSET.padding ]
            ], shapes );

        return {
            name: territory.name,
            codes: new Set( territory.regions.map( r => r.properties.NUTS_ID ) ),
            box: box,
            path: d3.geoPath().projection( insetProjection )
        };
    } );
}

/**
 * Devolve a caixa do território de uma região.
 *
 * @param {Object} region - Feature da região.
 * @returns {Object|undefined} A caixa, ou `undefined` se a região for continental.
 */
function insetOf( region ) {
    return insets.find( inset => inset.codes.has( region.properties.NUTS_ID ) );
}

/**
 * Devolve o caminho SVG de uma região, com a projeção da sua caixa (território) ou a do mapa.
 *
 * @param {Object} region - Feature da região.
 * @returns {string} Atributo `d` do caminho.
 */
function regionPath( region ) {
    let inset = insetOf( region );
    return inset === undefined ? path( region ) : inset.path( region );
}

/**
 * Desenha as molduras das caixas dos territórios (retângulo branco com o nome); as regiões são desenhadas por cima
 * em `drawCountryRegions`. Num território com uma só região (ex.: Açores, Madeira), toda a caixa é clicável,
 * porque as ilhas são alvos pequenos (classe `map_inset_clickable`).
 */
function drawInsetFrames() {
    let frames = insetLayer.selectAll( "g" )
        .data( insets, d => d.name )
        .join( enter => {
            let groups = enter.append( "g" )
                .attr( "class", "map_inset" )
                .on( "click", onInsetClick );
            groups.append( "rect" );
            groups.append( "text" );
            return groups;
        } )
            .classed( "map_inset_clickable", d => d.codes.size === 1 );

    frames.select( "rect" )
        .attr( "x", d => d.box.x )
        .attr( "y", d => d.box.y )
        .attr( "width", d => d.box.width )
        .attr( "height", d => d.box.height );

    frames.select( "text" )
        .attr( "x", d => d.box.x + INSET.padding )
        .attr( "y", d => d.box.y + INSET.labelHeight - 8 )
        .text( d => d.name );
}

/**
 * Desenha a legenda da escala de cor do mapa (por país ou por região; no saldo, com as etiquetas das pontas).
 *
 * @param {Function} colorScale - Escala de cor usada.
 * @param {string} metric - Métrica.
 * @param {string|null} focus - País em foco, ou `null`.
 */
function updateLegend( colorScale, metric, focus ) {
    let metricLabel = METRICS.find( m => m.value === metric ).label;
    let place = focus === null ? "country" : "region";

    drawColorLegend( legendBox, colorScale, {
        title: `${metricLabel} per ${place}`,
        diverging: metric === "balance",
        endLabels: metric === "balance" ? [ "← Sends more", "Receives more →" ] : null,
        swatches: [
            { fill: NO_DATA_COLOR, label: "No students with the current filters" },
            { fill: `url(#${HATCH.id})`, label: "Not part of the data" }
        ]
    } );
}

/**
 * Devolve a cor de um local: `NO_DATA_COLOR` sem estudantes, senão a cor da escala.
 *
 * @param {number|undefined} value - Valor do local.
 * @param {Function} colorScale - Escala de cor.
 * @returns {string} A cor.
 */
function fillFor( value, colorScale ) {
    if ( value === undefined ) {
        return NO_DATA_COLOR;
    }
    return colorScale( value );
}

/**
 * Constrói a tooltip de um local, ex.: "Portugal: 38,630 students sent".
 *
 * @param {string} name - Nome do país ou região.
 * @param {number|undefined} value - Valor, ou `undefined` sem estudantes.
 * @param {string} metric - Métrica.
 * @returns {string} A tooltip.
 */
function tooltipText( name, value, metric ) {
    if ( value === undefined ) {
        return `${name}: no students with the current filters`;
    }
    if ( metric === "balance" ) {
        return `${name}: ${formatSigned( value )} ${METRIC_TEXT.balance}`;
    }
    return `${name}: ${formatNumber( value )} ${METRIC_TEXT[metric]}`;
}

/**
 * Redesenha o mapa a partir do estado: enquadramento, valores com os filtros atuais e cores
 * (países, fluxos ou regiões), controlos e legenda.
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 */
export function updateMap( currentState ) {
    let rows = applyFilters( mapRows, currentState );

    fitProjection( currentState.focus );

    if ( currentState.focus !== null ) {
        drawCountryRegions( rows, currentState );
    } else if ( showsFlows( currentState ) ) {
        drawFlows( rows, currentState );
    } else {
        drawEurope( rows, currentState );
    }

    backButton.property( "hidden", currentState.focus === null );
    updateFlowsToggle( currentState );

    // Remove destaques anteriores (a tabela que os pediu foi redesenhada)
    highlightOnMap( null );

    // Posição da legenda: no mapa da Europa, em cima à direita (sobre a Rússia, fora dos dados), para não cobrir
    // a Península Ibérica; dentro de um país, em baixo à esquerda (o canto superior direito é das caixas)
    legendBox.classed( "map_legend_top", currentState.focus === null );
}

/**
 * Destaca um local no mapa (evento "highlight", em state/store.js): a região, se estiver desenhada;
 * senão o país (de uma região, o país correspondente). O elemento destacado é trazido para a frente (`raise`)
 * para o contorno não ficar coberto pelos vizinhos.
 *
 * @param {string|null} code - Código do país ou região, ou `null` para remover o destaque.
 */
export function highlightOnMap( code ) {
    let regionPaths = regionLayer.selectAll( "path" );
    let isRegion = d => code !== null && d.properties.NUTS_ID === code;
    let regionFound = !regionPaths.filter( isRegion ).empty();
    let isCountry = d => code !== null && !regionFound && d.properties.NUTS_ID === code.slice( 0, 2 );

    regionPaths
        .classed( "map_highlighted", isRegion )
        .filter( isRegion )
            .raise();

    countryPaths
        .classed( "map_highlighted", isCountry )
        .filter( isCountry )
            .raise();
}

/**
 * Indica se o mapa mostra os fluxos: caixa ativa, mapa da Europa e país selecionado.
 *
 * @param {Object} currentState - Estado partilhado.
 * @returns {boolean}
 */
function showsFlows( currentState ) {
    return currentState.flows && currentState.focus === null && currentState.country !== null;
}

/**
 * Sincroniza a caixa "Show flows" com o estado: inativa sem país selecionado (com explicação na tooltip)
 * e escondida dentro de um país.
 *
 * @param {Object} currentState - Estado partilhado.
 */
function updateFlowsToggle( currentState ) {
    let noCountry = currentState.country === null;

    flowsToggle
        .property( "hidden", currentState.focus !== null )
        .classed( "map_flows_disabled", noCountry )
        .attr( "title", noCountry
            ? "Select a country to see its flows"
            : `Colour each country by the students it exchanged with ${countryNames.get( currentState.country )}` );

    flowsToggle.select( "input" )
        .property( "checked", currentState.flows )
        .property( "disabled", noCountry );
}

/**
 * Desenha o mapa da Europa: países coloridos pela métrica e o país selecionado contornado.
 *
 * @param {Object[]} rows - Linhas filtradas.
 * @param {Object} currentState - Estado partilhado.
 */
function drawEurope( rows, currentState ) {
    let values = valuesByPlace( rows, currentState.metric, code => code.slice( 0, 2 ) );
    let colorScale = colorScaleFor( currentState.metric, values.values() );
    let valueOf = d => values.get( d.properties.NUTS_ID );

    updateLegend( colorScale, currentState.metric, null );

    countryPaths
        .attr( "fill", d => fillFor( valueOf( d ), colorScale ) )
        .classed( "map_country_selected", d => d.properties.NUTS_ID === currentState.country );

    countryPaths.select( "title" )
        .text( d => `${tooltipText( d.properties.NAME_ENGL, valueOf( d ), currentState.metric )}\n${ZOOM_HINT}` );

    regionLayer.selectAll( "path" )
        .remove();
}

/**
 * Desenha o mapa de fluxos (ver `FLOWS`): o país selecionado com cor fixa e os parceiros coloridos pelos
 * estudantes trocados com ele; sem trocas, os parceiros ficam com `NO_DATA_COLOR`.
 *
 * @param {Object[]} rows - Linhas filtradas.
 * @param {Object} currentState - Estado partilhado.
 */
function drawFlows( rows, currentState ) {
    let country = currentState.country;
    let name = countryNames.get( country );
    let flows = FLOWS[currentState.metric];
    let values = partnerValues( rows, country, currentState.metric );
    let colorScale = colorScaleFor( flows.partnerScale, values.values() );
    let codeOf = d => d.properties.NUTS_ID;

    drawColorLegend( legendBox, colorScale, {
        title: flows.legend( name ),
        diverging: currentState.metric === "balance",
        endLabels: currentState.metric === "balance" ? [ "← Sends more", "Receives more →" ] : null,
        swatches: [
            { fill: flows.selectedColor, label: `${name} (selected)` },
            { fill: NO_DATA_COLOR, label: "No students exchanged" },
            { fill: `url(#${HATCH.id})`, label: "Not part of the data" }
        ]
    } );

    countryPaths
        .attr( "fill", d => codeOf( d ) === country ? flows.selectedColor : fillFor( values.get( codeOf( d ) ), colorScale ) )
        .classed( "map_country_selected", d => codeOf( d ) === country );

    countryPaths.select( "title" )
        .text( d => {
            let partner = d.properties.NAME_ENGL;
            let value = values.get( codeOf( d ) );
            let text = `${partner}: no students exchanged with ${name}`;
            if ( codeOf( d ) === country ) {
                text = `${name} (selected)`;
            } else if ( value !== undefined ) {
                text = flows.tooltip( partner, value, name );
            }
            return `${text}\n${ZOOM_HINT}`;
        } );

    regionLayer.selectAll( "path" )
        .remove();
}

/**
 * Calcula o valor de cada parceiro no mapa de fluxos:
 * - `sent`: estudantes enviados pelo país selecionado a cada parceiro;
 * - `received`: estudantes enviados por cada parceiro ao país selecionado;
 * - `balance`: saldo do ponto de vista do parceiro (recebido do país selecionado − enviado para ele).
 * As mobilidades dentro do próprio país são excluídas.
 *
 * @param {Object[]} rows - Linhas filtradas.
 * @param {string} country - País selecionado.
 * @param {string} metric - Métrica.
 * @returns {Map<string, number>} Parceiro → valor (ex.: "ES" → 6693).
 */
function partnerValues( rows, country, metric ) {
    let { sent, received } = rowsOfPlace( rows, country );
    let sentTo = totalsBy( sent, d => d.dest.slice( 0, 2 ) );
    let receivedFrom = totalsBy( received, d => d.orig.slice( 0, 2 ) );
    sentTo.delete( country );
    receivedFrom.delete( country );

    if ( metric === "sent" ) {
        return sentTo;
    }
    if ( metric === "received" ) {
        return receivedFrom;
    }
    // Do ponto de vista do parceiro, os seus recebidos são os enviados do país selecionado, e vice-versa
    return balanceOf( receivedFrom, sentTo );
}

/**
 * Desenha o mapa de um país: regiões coloridas pela métrica (escala calculada só com as regiões do país),
 * restantes países a cinzento e a região selecionada contornada.
 *
 * @param {Object[]} rows - Linhas filtradas.
 * @param {Object} currentState - Estado partilhado.
 */
function drawCountryRegions( rows, currentState ) {
    let focus = currentState.focus;

    // Valores por região, restritos às regiões do país (a escala vai até à região do país com maior valor)
    let allRegions = valuesByPlace( rows, currentState.metric, code => code );
    let values = new Map( [ ...allRegions ].filter( ( [ code ] ) => code.startsWith( focus ) ) );
    let colorScale = colorScaleFor( currentState.metric, values.values() );
    let valueOf = d => values.get( d.properties.NUTS_ID );

    updateLegend( colorScale, currentState.metric, focus );

    countryPaths
        .attr( "fill", CONTEXT_COLOR )
        .classed( "map_country_selected", false );

    countryPaths.select( "title" )
        .text( d => `${d.properties.NAME_ENGL}\n${ZOOM_HINT}` );

    // Um path por região, com o código NUTS3 como chave (ao mudar de país, as regiões são substituídas;
    // ao mudar um filtro, são apenas recoloridas)
    let regionPaths = regionLayer.selectAll( "path" )
        .data( regionsOf( focus ), d => d.properties.NUTS_ID )
        .join( enter => {
            let paths = enter.append( "path" )
                .attr( "class", "map_region" )
                .on( "click", onRegionClick );
            paths.append( "title" );
            return paths;
        } )
            .attr( "d", regionPath )
            .attr( "fill", d => fillFor( valueOf( d ), colorScale ) )
            .classed( "map_region_selected", d => d.properties.NUTS_ID === currentState.region );

    regionPaths.select( "title" )
        .text( d => tooltipText( `${d.properties.NAME_LATN} (${d.properties.NUTS_ID})`, valueOf( d ), currentState.metric ) );
}
