/**
 * @file Vista: painel de detalhes, ao lado do mapa.
 *
 * Mostra o resumo do local selecionado, calculado apenas com os estudantes que cumprem os filtros:
 * - sem seleção: todos os países (total de estudantes, tabela de países ou regiões, evolução anual);
 * - país selecionado: enviados, recebidos e saldo (com a posição entre os países), tabela dos países parceiros
 *   ou das regiões do país, e evolução anual; um botão permite entrar no mapa do país ou voltar à Europa;
 * - região selecionada: o mesmo para a região (com a posição entre as regiões do seu país).
 * O título é um caminho ("All countries › Portugal › Região X") em que os níveis superiores são clicáveis.
 *
 * A tabela (components/sortableTable.js) tem dois separadores (países / regiões), colunas Sent, Received,
 * Balance e Share ordenáveis, as 10 primeiras linhas com a opção "Show all" e pesquisa por nome.
 * Passar o rato numa linha destaca o local no mapa; clicar seleciona-o.
 * O separador, a ordenação e a pesquisa são estado local do painel (`tableView`), não do estado partilhado.
 *
 * Se um filtro não tiver opções selecionadas, o painel indica qual em vez de mostrar zeros.
 * Cores: vermelho para enviados, azul para recebidos.
 */

import { drawNumberCards } from "../../components/numberCards.js";
import { drawSortableTable } from "../../components/sortableTable.js";
import { emptyFilters } from "../../domain/options.js";
import { COLORS } from "../../encoding/colors.js";
import { formatNumber, formatSigned } from "../../encoding/format.js";
import { exchangeTable, rankOf, sumParticipants, totalsBy } from "../../query/aggregate.js";
import { applyFilters, rowsOfPlace } from "../../query/filtering.js";
import {
    backToEurope, clearRegion, enterCountry, highlightPlace, selectCountry, showAllCountries, showRegion
} from "../../state/actions.js";
import { state } from "../../state/store.js";

/** Primeiro nível do caminho no título: volta ao resumo de todos os países e ao mapa da Europa. */
const ALL_COUNTRIES_STEP = { label: "All countries", onClick: showAllCountries };

/** Número de linhas da tabela antes de "Show all". */
const TABLE_LIMIT = 10;

// Formatos: proporções (0.091 → "9.1%") e variações anuais (0.052 → "+5%", −0.38 → "−38%")
const formatShare = d3.format( ".1%" );
const formatChange = d3.format( "+.0%" );

// Referências guardadas em drawDetails e usadas em updateDetails:
// contentor do painel, nomes dos países e dados das regiões ({ rows, regionShapes, regionNames })
let detailsContainer;
let countryNames;
let regionData;

/**
 * Estado local da tabela.
 *
 * @property {"countries"|"regions"} tab - Separador ativo.
 * @property {{ key: string, descending: boolean }} sort - Ordenação.
 * @property {string} query - Texto da pesquisa.
 * @property {boolean} showAll - Se mostra todas as linhas ou só as primeiras `TABLE_LIMIT`.
 * @property {string|null} place - Local a que a pesquisa e o "Show all" se referem; ao mudar de local, ambos são
 *     repostos (o separador e a ordenação mantêm-se, para facilitar a comparação entre locais).
 */
let tableView = { tab: "countries", sort: { key: "sent", descending: true }, query: "", showAll: false, place: null };

/**
 * Cache das tabelas da Europa (todos os países e todas as regiões) para o resultado da filtragem atual.
 * Usadas no resumo de todos os países e na posição de um país ("#3 of 33"), evitando recalcular sobre todas
 * as linhas quando só muda o país selecionado.
 */
let europeMemory = { rows: null, countries: null, regions: null };

/**
 * Cria o painel e desenha o resumo inicial.
 *
 * @param {d3.Selection} container - Contentor do painel (ex.: `d3.select( "#details" )`).
 * @param {Map<string, string>} names - Nome de cada país (ex.: "PT" → "Portugal").
 * @param {{ rows: Object[], regionShapes: Object[], regionNames: Map<string, string> }} data - Dados de `loadRegionData`.
 */
export function drawDetails( container, names, data ) {
    detailsContainer = container;
    countryNames = names;
    regionData = data;
    updateDetails( state );
}

/**
 * Redesenha o painel a partir do estado: filtra as linhas, calcula o resumo e desenha-o
 * (da região selecionada, senão do país selecionado, senão de todos os países).
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 */
export function updateDetails( currentState ) {
    let filteredRows = applyFilters( regionData.rows, currentState );
    let years = d3.range( currentState.years[0], currentState.years[1] + 1 );
    let place = currentState.region ?? currentState.country;

    if ( tableView.place !== place ) {
        tableView.place = place;
        tableView.query = "";
        tableView.showAll = false;
    }

    let summary = summarize( filteredRows, currentState, years );
    renderDetails( currentState, summary );
}

// ---------- preparação ----------

/**
 * Calcula o resumo do local selecionado.
 *
 * Enviados são as linhas com origem no local e recebidos as linhas com destino no local (`rowsOfPlace`);
 * sem local, ambos são todas as linhas (na Europa, enviados = recebidos).
 * As tabelas (`exchangeTable`) dependem do nível:
 * - Europa: países e regiões, cada um com os seus totais;
 * - país: países parceiros e regiões do próprio país;
 * - região: países parceiros e regiões parceiras.
 * Nos parceiros, `sent` são os estudantes enviados ao parceiro e `received` os recebidos dele
 * (os dados não têm mobilidades dentro do mesmo país, por isso o próprio país nunca é parceiro).
 *
 * @param {Object[]} rows - Linhas filtradas.
 * @param {Object} currentState - Estado partilhado (usa `country` e `region`).
 * @param {number[]} years - Anos da tabela anual (ex.: `[ 2019, 2020, … ]`).
 * @returns {Object} `{ sent, received, years, countries, regions }` e ainda `sendingCountries` e
 *     `receivingCountries` (Europa) ou `standing` (país ou região; ver `standingOf`).
 */
function summarize( rows, currentState, years ) {
    let code = currentState.region ?? currentState.country;
    let { sent: sentRows, received: receivedRows } = rowsOfPlace( rows, code );
    let europe = europeTables( rows );
    let countryOf = nuts => nuts.slice( 0, 2 );
    let regionOf = nuts => nuts;

    let summary = {
        sent: sumParticipants( sentRows ),
        received: sumParticipants( receivedRows ),
        years: yearsOf( sentRows, receivedRows, years )
    };

    if ( code === null ) {
        summary.countries = europe.countries;
        summary.regions = europe.regions;
        summary.sendingCountries = europe.countries.filter( d => d.sent > 0 ).length;
        summary.receivingCountries = europe.countries.filter( d => d.received > 0 ).length;
        return summary;
    }

    // Parceiros: os enviados contam para o destino e os recebidos para a origem
    summary.countries = exchangeTable( sentRows, d => countryOf( d.dest ), receivedRows, d => countryOf( d.orig ) );

    if ( currentState.region === null ) {
        // País: as suas regiões, com os seus totais; posição entre todos os países
        summary.regions = exchangeTable( sentRows, d => regionOf( d.orig ), receivedRows, d => regionOf( d.dest ) );
        summary.standing = standingOf( europe.countries, code );
    } else {
        // Região: regiões parceiras; posição entre as regiões do seu país
        summary.regions = exchangeTable( sentRows, d => regionOf( d.dest ), receivedRows, d => regionOf( d.orig ) );
        let country = rowsOfPlace( rows, currentState.country );
        let countryRegions = exchangeTable( country.sent, d => d.orig, country.received, d => d.dest );
        summary.standing = standingOf( countryRegions, code );
    }
    return summary;
}

/**
 * Devolve as tabelas da Europa (com cache, ver `europeMemory`).
 *
 * @param {Object[]} rows - Linhas filtradas.
 * @returns {{ rows: Object[], countries: Object[], regions: Object[] }} Tabelas de países e de regiões.
 */
function europeTables( rows ) {
    if ( europeMemory.rows !== rows ) {
        europeMemory = {
            rows,
            countries: exchangeTable( rows, d => d.orig.slice( 0, 2 ), rows, d => d.dest.slice( 0, 2 ) ),
            regions: exchangeTable( rows, d => d.orig, rows, d => d.dest )
        };
    }
    return europeMemory;
}

/**
 * Calcula a posição de um local entre os restantes da sua tabela (ex.: Portugal entre os países).
 * Nos enviados contam apenas os locais que enviaram estudantes (há países que só recebem), nos recebidos
 * os que receberam, e no saldo todos; um local sem enviados (ou sem recebidos) não tem posição nessa métrica.
 *
 * @param {Object[]} table - Tabela de `exchangeTable`.
 * @param {string} code - Código do local.
 * @returns {{ sentCount: number, receivedCount: number, balanceCount: number, sentRank: number|null,
 *     receivedRank: number|null, balanceRank: number|null, sentShare: number, receivedShare: number }}
 *     Número de locais considerados, posições (1 = maior) e proporções do total (0 a 1).
 */
function standingOf( table, code ) {
    let entry = table.find( d => d.key === code ) ?? { sent: 0, received: 0 };
    let totalSent = d3.sum( table, d => d.sent );
    let totalReceived = d3.sum( table, d => d.received );

    return {
        sentCount: table.filter( d => d.sent > 0 ).length,
        receivedCount: table.filter( d => d.received > 0 ).length,
        balanceCount: table.length,
        sentRank: entry.sent > 0 ? rankOf( table, code, "sent" ) : null,
        receivedRank: entry.received > 0 ? rankOf( table, code, "received" ) : null,
        balanceRank: rankOf( table, code, "balance" ),
        sentShare: totalSent === 0 ? 0 : entry.sent / totalSent,
        receivedShare: totalReceived === 0 ? 0 : entry.received / totalReceived
    };
}

/**
 * Calcula os totais de cada ano e a variação face ao ano anterior.
 *
 * @param {Object[]} sentRows - Linhas dos enviados.
 * @param {Object[]} receivedRows - Linhas dos recebidos.
 * @param {number[]} years - Anos.
 * @returns {{ year: number, sent: number, received: number, sentChange: number|null, receivedChange: number|null }[]}
 *     Variação relativa (ex.: −0.38), ou `null` no primeiro ano e quando o ano anterior não tem estudantes.
 */
function yearsOf( sentRows, receivedRows, years ) {
    let sentByYear = totalsBy( sentRows, d => d.year );
    let receivedByYear = totalsBy( receivedRows, d => d.year );
    let changeOf = ( totals, year ) => {
        let before = totals.get( year - 1 ) ?? 0;
        if ( year === years[0] || before === 0 ) {
            return null;
        }
        return ( totals.get( year ) ?? 0 ) / before - 1;
    };

    return years.map( year => ( {
        year,
        sent: sentByYear.get( year ) ?? 0,
        received: receivedByYear.get( year ) ?? 0,
        sentChange: changeOf( sentByYear, year ),
        receivedChange: changeOf( receivedByYear, year )
    } ) );
}

// ---------- desenho ----------

/**
 * Desenha o resumo do nível atual (Europa, país ou região). Com um filtro vazio, mostra apenas o título
 * e a indicação do filtro em causa.
 *
 * @param {Object} currentState - Estado partilhado.
 * @param {Object} summary - Resultado de `summarize`.
 */
function renderDetails( currentState, summary ) {
    let empty = emptyFilters( currentState );

    detailsContainer.html( "" );
    if ( currentState.region !== null ) {
        renderOneRegion( currentState, summary, empty );
    } else if ( currentState.country !== null ) {
        renderOneCountry( currentState, summary, empty );
    } else {
        renderAllCountries( summary, empty );
    }
}

/**
 * Desenha o resumo de todos os países (enviados = recebidos, por isso há um só total e uma só coluna anual).
 *
 * @param {Object} summary - Resultado de `summarize`.
 * @param {Object[]} empty - Filtros sem opções selecionadas.
 */
function renderAllCountries( summary, empty ) {
    renderHeader().title
        .text( "All countries" );
    if ( empty.length > 0 ) {
        renderEmptyNote( empty );
        return;
    }
    renderTotals( [
        { label: "Students", value: formatNumber( summary.sent ) },
        { label: "Sending countries", value: summary.sendingCountries },
        { label: "Receiving countries", value: summary.receivingCountries }
    ] );
    renderTable( summary, {
        tabs: { countries: "Countries", regions: "Regions" },
        partners: false,
        place: "all countries"
    } );
    renderYears( summary.years, [
        { label: "Year", value: d => d.year },
        { label: "Students", value: d => formatNumber( d.sent ) },
        { label: "Change", value: d => changeText( d.sentChange ), title: "Change from the year before" }
    ] );
}

/**
 * Desenha o resumo de um país, com o botão para entrar no mapa do país (ou voltar à Europa).
 *
 * @param {Object} currentState - Estado partilhado (usa `country` e `focus`).
 * @param {Object} summary - Resultado de `summarize`.
 * @param {Object[]} empty - Filtros sem opções selecionadas.
 */
function renderOneCountry( currentState, summary, empty ) {
    let code = currentState.country;
    let name = countryName( code );
    let { header, title } = renderHeader();
    renderCrumbs( title, [ ALL_COUNTRIES_STEP ], name );
    renderMapButton( header, code, currentState.focus );
    if ( empty.length > 0 ) {
        renderEmptyNote( empty );
        return;
    }

    renderPlaceTotals( summary, "countries", "all" );
    renderTable( summary, {
        tabs: { countries: "Partner countries", regions: "Its regions" },
        partners: true,
        regionsArePartners: false,
        place: name
    } );
    renderYearsBothSides( summary.years );
}

/**
 * Desenha o resumo de uma região; no título, o nome do país volta ao resumo do país.
 *
 * @param {Object} currentState - Estado partilhado (usa `country`, `region` e `focus`).
 * @param {Object} summary - Resultado de `summarize`.
 * @param {Object[]} empty - Filtros sem opções selecionadas.
 */
function renderOneRegion( currentState, summary, empty ) {
    let name = countryName( currentState.country );
    let { header, title } = renderHeader();
    renderCrumbs( title, [
        ALL_COUNTRIES_STEP,
        { label: name, onClick: clearRegion }
    ], regionData.regionNames.get( currentState.region ) ?? currentState.region );

    renderMapButton( header, currentState.country, currentState.focus );
    if ( empty.length > 0 ) {
        renderEmptyNote( empty );
        return;
    }

    renderPlaceTotals( summary, "regions", name );
    renderTable( summary, {
        tabs: { countries: "Partner countries", regions: "Partner regions" },
        partners: true,
        regionsArePartners: true,
        place: regionName( currentState.region )
    } );
    renderYearsBothSides( summary.years );
}

/**
 * Desenha os cartões de um país ou região (enviados, recebidos, saldo), com a posição e a proporção do total
 * por baixo (ex.: "#8 of 36" e "3.2% of all"; numa região, "#1 of 22" e "45.6% of Portugal") e o mesmo por extenso
 * na tooltip.
 *
 * @param {Object} summary - Resultado de `summarize` (com `standing`).
 * @param {"countries"|"regions"} kind - Tipo de locais comparados.
 * @param {string} whole - Total de referência ("all" ou o nome do país).
 */
function renderPlaceTotals( summary, kind, whole ) {
    let standing = summary.standing;
    let among = kind === "countries" ? "countries" : `regions of ${whole}`;
    let ofWhole = verb => whole === "all" ? `all the students ${verb}` : `the students ${verb} by ${whole}`;
    let rankText = ( rank, count ) => rank === null ? "–" : `#${rank} of ${count}`;
    let rankTitle = ( rank, count, what ) => rank === null ? "" : `${ordinal( rank )} of the ${count} ${among} ${what}`;

    renderTotals( [
        {
            label: "Sent",
            value: formatNumber( summary.sent ),
            note: `${rankText( standing.sentRank, standing.sentCount )}\n${formatShare( standing.sentShare )} of ${whole}`,
            title: `${rankTitle( standing.sentRank, standing.sentCount, "that sent students" )}; `
                + `${formatShare( standing.sentShare )} of ${ofWhole( "sent" )}`
        },
        {
            label: "Received",
            value: formatNumber( summary.received ),
            note: `${rankText( standing.receivedRank, standing.receivedCount )}\n${formatShare( standing.receivedShare )} of ${whole}`,
            title: `${rankTitle( standing.receivedRank, standing.receivedCount, "that received students" )}; `
                + `${formatShare( standing.receivedShare )} of ${ofWhole( "received" )}`
        },
        {
            label: "Balance (received − sent)",
            value: formatSigned( summary.received - summary.sent ),
            note: rankText( standing.balanceRank, standing.balanceCount ),
            title: `${rankTitle( standing.balanceRank, standing.balanceCount, "by balance" )} (1st = the one that receives the most more than it sends)`
        }
    ] );
}

/**
 * Indica os filtros sem opções selecionadas, ex.: "No students match the filters: tick at least one option in Gender."
 *
 * @param {Object[]} empty - Filtros sem opções selecionadas.
 */
function renderEmptyNote( empty ) {
    let names = new Intl.ListFormat( "en", { type: "conjunction" } )
        .format( empty.map( filter => filter.title ) );

    detailsContainer.append( "p" )
        .attr( "class", "details_empty" )
        .text( `No students match the filters: tick at least one option in ${names}.` );
}

/**
 * Escreve o caminho no título (ex.: "All countries › Portugal › Região X"); os níveis superiores são botões.
 *
 * @param {d3.Selection} title - Elemento do título (vazio).
 * @param {{ label: string, onClick: Function }[]} steps - Níveis superiores.
 * @param {string} current - Nome do local atual.
 */
function renderCrumbs( title, steps, current ) {
    steps.forEach( step => {
        title.append( "button" )
            .attr( "class", "details_crumb" )
            .attr( "type", "button" )
            .text( step.label )
            .on( "click", step.onClick );

        title.append( "span" )
            .text( " › " );
    } );

    title.append( "span" )
        .text( current );
}

/**
 * Cria o cabeçalho do resumo: título à esquerda e, opcionalmente, um botão à direita.
 *
 * @returns {{ header: d3.Selection, title: d3.Selection }} O cabeçalho e o título (vazio).
 */
function renderHeader() {
    let header = detailsContainer.append( "div" )
        .attr( "class", "details_header" );

    let title = header.append( "h2" )
        .attr( "class", "details_title" );

    return { header, title };
}

/**
 * Cria o botão de navegação do mapa (equivalente ao duplo clique e ao botão do mapa):
 * "Show regions →" no mapa da Europa (entra no país) ou "← Back to Europe" dentro do país
 * (volta à Europa, mantendo o país selecionado).
 *
 * @param {d3.Selection} parent - Contentor do botão.
 * @param {string} code - Código do país.
 * @param {string|null} focus - País em foco no mapa, ou `null`.
 */
function renderMapButton( parent, code, focus ) {
    let inside = focus !== null;

    parent.append( "button" )
        .attr( "class", "button" )
        .attr( "type", "button" )
        .text( inside ? "← Back to Europe" : "Show regions →" )
        .on( "click", () => {
            if ( inside ) {
                backToEurope();
            } else {
                enterCountry( code );
            }
        } );
}

/**
 * Desenha os cartões de totais (components/numberCards.js).
 *
 * @param {Object[]} totals - Cartões `{ label, value, note, title }`.
 */
function renderTotals( totals ) {
    drawNumberCards( detailsContainer, totals );
}

// ---------- tabela de países e regiões ----------

/**
 * Desenha a secção da tabela: separadores e pesquisa (criados uma vez) e a tabela, redesenhada por `refresh`
 * ao mudar de separador, de ordenação ou de pesquisa (a caixa de pesquisa não é recriada e mantém o foco).
 *
 * @param {Object} summary - Resultado de `summarize` (usa `countries` e `regions`).
 * @param {Object} settings - Configuração:
 * @param {{ countries: string, regions: string }} settings.tabs - Nomes dos separadores.
 * @param {boolean} settings.partners - Se as linhas são parceiros (colunas "Sent to" / "Received from").
 * @param {boolean} [settings.regionsArePartners] - Com `partners`: se as regiões também são parceiras (resumo de
 *     uma região) ou são as regiões do próprio país (resumo de um país).
 * @param {string} settings.place - Nome do local do resumo, usado nas tooltips (ex.: "Portugal").
 */
function renderTable( summary, settings ) {
    let section = detailsContainer.append( "section" )
        .attr( "class", "details_section details_table" );

    let controls = section.append( "div" )
        .attr( "class", "details_table_controls" );

    let tabs = controls.append( "div" )
        .attr( "class", "details_tabs" )
        .attr( "role", "group" )
        .selectAll( "button" )
            .data( Object.keys( settings.tabs ) )
            .join( "button" )
                .attr( "type", "button" )
                .attr( "class", "details_tab" )
                .text( tab => settings.tabs[tab] );

    let search = controls.append( "input" )
        .attr( "type", "search" )
        .attr( "class", "details_search" )
        .attr( "placeholder", "Search…" )
        .attr( "aria-label", "Search by name or code" )
        .property( "value", tableView.query );

    let body = section.append( "div" );

    let refresh = () => {
        tabs.attr( "aria-pressed", tab => String( tab === tableView.tab ) );
        search.attr( "placeholder", tableView.tab === "countries" ? "Search a country…" : "Search a region…" );
        body.html( "" );
        renderTableBody( body, summary, settings, refresh );
    };

    tabs.on( "click", ( event, tab ) => {
        tableView.tab = tab;
        tableView.showAll = false;
        refresh();
    } );

    search.on( "input", event => {
        tableView.query = event.target.value;
        refresh();
    } );

    refresh();
}

/**
 * Desenha a tabela e, por baixo, o botão "Show all" / "Show top 10". Com pesquisa ativa, mostra todas as
 * linhas correspondentes, sem limite.
 *
 * @param {d3.Selection} body - Contentor da tabela.
 * @param {Object} summary - Resultado de `summarize`.
 * @param {Object} settings - Configuração (ver `renderTable`).
 * @param {Function} refresh - Redesenha a tabela.
 */
function renderTableBody( body, summary, settings, refresh ) {
    let isCountries = tableView.tab === "countries";
    let entries = isCountries ? summary.countries : summary.regions;
    let nameOf = isCountries ? countryName : regionName;

    // Nome de cada linha, usado na apresentação, na ordenação e na pesquisa
    let rows = entries.map( entry => ( { ...entry, name: nameOf( entry.key ) } ) );
    let query = simplify( tableView.query.trim() );
    let matches = query === "" ? rows : rows.filter( row => simplify( row.name ).includes( query ) );

    if ( matches.length === 0 ) {
        body.append( "p" )
            .attr( "class", "details_message" )
            .text( query === "" ? "None." : `Nothing matches “${tableView.query.trim()}”.` );
        return;
    }

    let partners = settings.partners && ( isCountries || settings.regionsArePartners );
    let limit = tableView.showAll || query !== "" ? Infinity : TABLE_LIMIT;

    drawSortableTable( body, matches, {
        columns: tableColumns( isCountries ? "Country" : "Region", partners, settings.place ),
        sort: tableView.sort,
        limit: limit,
        onSort: key => {
            let same = tableView.sort.key === key;
            // Mesma coluna: inverte a ordem; coluna nova: números por ordem decrescente, nomes de A a Z
            tableView.sort = { key, descending: same ? !tableView.sort.descending : key !== "name" };
            refresh();
        },
        onRowClick: row => {
            highlightPlace( null );
            if ( isCountries ) {
                selectCountry( row.key );
            } else {
                showRegion( row.key );
            }
        },
        onRowEnter: row => highlightPlace( row.key ),
        onRowLeave: () => highlightPlace( null ),
        rowTitle: row => isCountries ? `Click to select ${row.name}` : `Click to see ${row.name} on the map`
    } );

    // Alternar entre todas as linhas e as primeiras (só quando há mais linhas do que o limite)
    if ( query === "" && matches.length > TABLE_LIMIT ) {
        body.append( "button" )
            .attr( "type", "button" )
            .attr( "class", "details_more" )
            .text( tableView.showAll ? `Show top ${TABLE_LIMIT}` : `Show all ${matches.length}` )
            .on( "click", () => {
                tableView.showAll = !tableView.showAll;
                refresh();
            } );
    }
}

/**
 * Define as colunas da tabela. Nos parceiros, os títulos indicam a direção ("Sent to", "Received from")
 * e as tooltips referem que os valores são as trocas com o local do resumo.
 * As barras do saldo são azuis para valores positivos e vermelhas para negativos.
 *
 * @param {string} nameLabel - Título da primeira coluna ("Country" ou "Region").
 * @param {boolean} partners - Se as linhas são parceiros.
 * @param {string} place - Nome do local do resumo (ex.: "Portugal").
 * @returns {Object[]} Colunas no formato de `drawSortableTable`.
 */
function tableColumns( nameLabel, partners, place ) {
    return [
        {
            key: "name",
            label: nameLabel,
            value: row => row.name
        },
        {
            key: "sent",
            label: partners ? "Sent to" : "Sent",
            title: partners ? `Students ${place} sent to each one` : "Students sent",
            value: row => row.sent,
            text: row => formatNumber( row.sent ),
            numeric: true,
            barColor: () => COLORS.sent
        },
        {
            key: "received",
            label: partners ? "Received from" : "Received",
            title: partners ? `Students ${place} received from each one` : "Students received",
            value: row => row.received,
            text: row => formatNumber( row.received ),
            numeric: true,
            barColor: () => COLORS.received
        },
        {
            key: "balance",
            label: "Balance",
            title: partners
                ? `What ${place} received from each one − what it sent to it`
                : "Received − sent",
            value: row => row.balance,
            text: row => formatSigned( row.balance ),
            numeric: true,
            barColor: row => row.balance < 0 ? COLORS.sent : COLORS.received
        },
        {
            key: "share",
            label: "Share",
            title: partners
                ? `Part of all the students ${place} exchanged (sent + received)`
                : "Part of all the students moved (sent + received)",
            value: row => row.share,
            text: row => formatShare( row.share ),
            numeric: true,
            barColor: () => COLORS.all
        }
    ];
}

// ---------- tabela anual ----------

/**
 * Desenha a tabela anual de um país ou região: enviados e recebidos, cada um com a variação face ao ano anterior.
 *
 * @param {Object[]} years - Resultado de `yearsOf`.
 */
function renderYearsBothSides( years ) {
    renderYears( years, [
        { label: "Year", value: d => d.year },
        { label: "Sent", value: d => formatNumber( d.sent ) },
        { label: "Change", value: d => changeText( d.sentChange ), title: "Change in sent from the year before" },
        { label: "Received", value: d => formatNumber( d.received ) },
        { label: "Change", value: d => changeText( d.receivedChange ), title: "Change in received from the year before" }
    ] );
}

/**
 * Desenha uma tabela com uma linha por ano.
 *
 * @param {Object[]} years - Resultado de `yearsOf`.
 * @param {{ label: string, value: Function, title: string }[]} columns - Colunas: título, valor de cada ano
 *     e, opcionalmente, tooltip do título.
 */
function renderYears( years, columns ) {
    let section = detailsContainer.append( "section" )
        .attr( "class", "details_section" );

    section.append( "h3" )
        .text( "By year" );

    let table = section.append( "table" )
        .attr( "class", "details_years" );

    table.append( "thead" )
        .append( "tr" )
            .selectAll( "th" )
                .data( columns )
                .join( "th" )
                    .attr( "title", column => column.title ?? null )
                    .text( column => column.label );

    table.append( "tbody" )
        .selectAll( "tr" )
            .data( years )
            .join( "tr" )
                .selectAll( "td" )
                    .data( d => columns.map( column => column.value( d ) ) )
                    .join( "td" )
                        .text( value => value );
}

// ---------- auxiliares ----------

/**
 * Formata uma variação anual, ex.: "−38%"; sem variação, devolve "–".
 *
 * @param {number|null} change - Variação relativa.
 * @returns {string} A variação formatada.
 */
function changeText( change ) {
    return change === null ? "–" : formatChange( change );
}

/**
 * Devolve o nome de um país (ou o código, se não houver nome).
 *
 * @param {string} code - Código do país (ex.: "PT").
 * @returns {string} O nome (ex.: "Portugal").
 */
function countryName( code ) {
    return countryNames.get( code ) ?? code;
}

/**
 * Devolve o nome de uma região seguido do código.
 *
 * @param {string} code - Código NUTS3 (ex.: "PT170").
 * @returns {string} Ex.: "Área Metropolitana de Lisboa (PT170)".
 */
function regionName( code ) {
    return `${regionData.regionNames.get( code ) ?? code} (${code})`;
}

/**
 * Escreve uma posição como ordinal em inglês (1 → "1st", 2 → "2nd", 11 → "11th", 22 → "22nd").
 *
 * @param {number} rank - Posição.
 * @returns {string} O ordinal.
 */
function ordinal( rank ) {
    let lastTwo = rank % 100;
    let last = rank % 10;
    if ( lastTwo >= 11 && lastTwo <= 13 ) {
        return `${rank}th`;
    }
    return `${rank}${ { 1: "st", 2: "nd", 3: "rd" }[last] ?? "th" }`;
}

/**
 * Normaliza um texto para a pesquisa: minúsculas e sem acentos (ex.: "area" corresponde a "Área").
 *
 * @param {string} text - Texto.
 * @returns {string} Texto normalizado.
 */
function simplify( text ) {
    return text.toLowerCase()
        .normalize( "NFD" )
        .replace( /\p{Diacritic}/gu, "" );
}
