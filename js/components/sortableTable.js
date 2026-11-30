/**
 * @file Componente: tabela ordenável com barras nas células.
 *
 * Clicar no título de uma coluna pede a ordenação por essa coluna (`settings.onSort`); quem chama
 * decide a nova ordem e volta a desenhar a tabela. Na coluna de ordenação, cada valor tem por trás
 * uma barra proporcional ao seu valor absoluto.
 * É genérico: as linhas, as colunas e as ações do rato são definidas por quem o usa.
 * Usado pelo painel de detalhes (Explorar).
 */

/**
 * Desenha a tabela.
 *
 * @param {d3.Selection} container - Contentor da tabela.
 * @param {Object[]} rows - Linhas (objetos com os campos usados pelas colunas).
 * @param {Object} settings - Configuração:
 * @param {Object[]} settings.columns - Colunas, por ordem:
 * @param {string} settings.columns[].key - Identificador da coluna (usado em `sort.key`).
 * @param {string} settings.columns[].label - Título.
 * @param {string} [settings.columns[].title] - Tooltip do título.
 * @param {Function} settings.columns[].value - Valor da linha nesta coluna, usado para ordenar.
 * @param {Function} [settings.columns[].text] - Texto da célula (por omissão, o próprio valor).
 * @param {boolean} [settings.columns[].numeric] - Coluna numérica (alinhada à direita, ordenação numérica).
 * @param {Function} [settings.columns[].barColor] - Cor da barra de fundo de uma linha, quando a tabela
 *     está ordenada por esta coluna.
 * @param {{ key: string, descending: boolean }} settings.sort - Coluna e sentido da ordenação.
 * @param {Function} settings.onSort - Chamada com a `key` da coluna cujo título foi clicado.
 * @param {number} [settings.limit] - Número máximo de linhas mostradas, depois de ordenar (por omissão, todas).
 * @param {Function} [settings.onRowClick] - Chamada com a linha clicada.
 * @param {Function} [settings.onRowEnter] - Chamada com a linha quando o rato entra nela.
 * @param {Function} [settings.onRowLeave] - Chamada com a linha quando o rato sai dela.
 * @param {Function} [settings.rowTitle] - Devolve a tooltip de uma linha.
 * @returns {d3.Selection} O elemento `table` criado.
 */
export function drawSortableTable( container, rows, settings ) {
    let columns = settings.columns;
    let sortColumn = columns.find( column => column.key === settings.sort.key ) ?? columns[0];
    let sorted = sortRows( rows, sortColumn, settings.sort.descending );
    let shown = sorted.slice( 0, settings.limit ?? sorted.length );
    let textOf = ( column, row ) => column.text ? column.text( row ) : column.value( row );

    let table = container.append( "table" )
        .attr( "class", "sortable_table" )
        .classed( "sortable_table_clickable", Boolean( settings.onRowClick ) );

    // Títulos como botões; a coluna de ordenação tem uma seta (▼ decrescente, ▲ crescente) e aria-sort
    table.append( "thead" )
        .append( "tr" )
            .selectAll( "th" )
                .data( columns )
                .join( "th" )
                    .classed( "sortable_table_numeric", column => column.numeric === true )
                    .attr( "aria-sort", column => {
                        if ( column !== sortColumn ) {
                            return null;
                        }
                        return settings.sort.descending ? "descending" : "ascending";
                    } )
                    .append( "button" )
                        .attr( "type", "button" )
                        .attr( "title", column => column.title ?? `Sort by ${column.label}` )
                        .text( column => {
                            if ( column !== sortColumn ) {
                                return column.label;
                            }
                            return `${column.label} ${settings.sort.descending ? "▼" : "▲"}`;
                        } )
                        .on( "click", ( event, column ) => settings.onSort( column.key ) );

    let lines = table.append( "tbody" )
        .selectAll( "tr" )
            .data( shown )
            .join( "tr" )
                .attr( "title", row => settings.rowTitle ? settings.rowTitle( row ) : null );

    if ( settings.onRowClick ) {
        lines.on( "click", ( event, row ) => settings.onRowClick( row ) );
    }
    if ( settings.onRowEnter ) {
        lines.on( "mouseenter", ( event, row ) => settings.onRowEnter( row ) );
    }
    if ( settings.onRowLeave ) {
        lines.on( "mouseleave", ( event, row ) => settings.onRowLeave( row ) );
    }

    let cells = lines.selectAll( "td" )
        .data( row => columns.map( column => ( { column, row } ) ) )
        .join( "td" )
            .classed( "sortable_table_numeric", cell => cell.column.numeric === true );

    // Barras de fundo na coluna de ordenação; o maior valor absoluto de todas as linhas (não só das visíveis)
    // corresponde à largura total da célula
    if ( sortColumn.barColor ) {
        let largest = d3.max( rows, row => Math.abs( sortColumn.value( row ) ) ) || 1;
        cells.filter( cell => cell.column === sortColumn )
            .append( "span" )
                .attr( "class", "sortable_table_bar" )
                .style( "width", cell => `${Math.abs( sortColumn.value( cell.row ) ) / largest * 100}%` )
                .style( "background", cell => sortColumn.barColor( cell.row ) );
    }

    cells.append( "span" )
        .attr( "class", "sortable_table_text" )
        .text( cell => textOf( cell.column, cell.row ) );

    return table;
}

/**
 * Ordena as linhas por uma coluna, sem alterar a lista original.
 * Colunas numéricas são ordenadas pelo valor; as restantes alfabeticamente (`localeCompare`).
 *
 * @param {Object[]} rows - Linhas.
 * @param {Object} column - Coluna de ordenação.
 * @param {boolean} descending - Ordem decrescente (ou de Z para A).
 * @returns {Object[]} Nova lista ordenada.
 */
function sortRows( rows, column, descending ) {
    let compare = column.numeric
        ? ( a, b ) => column.value( a ) - column.value( b )
        : ( a, b ) => String( column.value( a ) ).localeCompare( String( column.value( b ) ) );

    return [ ...rows ].sort( ( a, b ) => descending ? compare( b, a ) : compare( a, b ) );
}
