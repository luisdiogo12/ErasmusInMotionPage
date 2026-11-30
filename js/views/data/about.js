/**
 * @file Vista: partes desenhadas da página Dados (o restante é texto estático em data.html).
 *
 * - `drawSummary`: números principais do dataset, em cartões;
 * - `drawPipeline`: tratamento dos dados, com uma barra por passo (registos restantes);
 * - `drawCodes`: tabelas de códigos dos níveis de ensino e das áreas de estudo.
 * O conteúdo é definido em pages/data.js.
 */

import { drawBarList } from "../../components/barList.js";
import { drawNumberCards } from "../../components/numberCards.js";
import { formatNumber } from "../../encoding/format.js";

/** Cor da barra do último passo (o dataset do site): a cor principal. */
const FINAL_STEP_COLOR = "var(--accent)";
/** Cor das barras dos passos anteriores: uma versão clara da cor principal. */
const STEP_COLOR = "#919fb5";

/**
 * Desenha os números principais em cartões (components/numberCards.js).
 *
 * @param {d3.Selection} container - Contentor dos cartões.
 * @param {{ value: string, label: string }[]} numbers - Valores formatados e descrições.
 */
export function drawSummary( container, numbers ) {
    drawNumberCards( container, numbers );
}

/**
 * Desenha o tratamento dos dados (components/barList.js): uma linha por passo, com o nome, a descrição,
 * uma barra proporcional ao número de registos (o dataset original ocupa a calha toda), e os registos e estudantes.
 *
 * @param {d3.Selection} container - Contentor do gráfico.
 * @param {{ step: string, detail: string, records: number, students: number }[]} steps - Passos, por ordem.
 */
export function drawPipeline( container, steps ) {
    let bars = steps.map( ( d, i ) => ( {
        label: d.step,
        sublabel: d.detail,
        value: d.records,
        text: `${formatNumber( d.records )} records`,
        subtext: `${formatNumber( d.students )} students`,
        color: i === steps.length - 1 ? FINAL_STEP_COLOR : STEP_COLOR
    } ) );

    drawBarList( container, bars, { labelWidth: "15rem", valueWidth: "9rem" } );
}

/**
 * Desenha uma tabela por classificação, com o código guardado nos dados e o nome apresentado no site.
 *
 * @param {d3.Selection} container - Contentor das tabelas.
 * @param {{ title: string, options: { value: *, label: string }[] }[]} lists - Classificações e respetivas opções.
 */
export function drawCodes( container, lists ) {
    lists.forEach( list => {
        let box = container.append( "div" )
            .attr( "class", "data_code_list" );

        box.append( "h3" )
            .text( list.title );

        let rows = box.append( "table" )
            .attr( "class", "data_table" )
            .append( "tbody" )
            .selectAll( "tr" )
            .data( list.options )
            .join( "tr" );

        rows.append( "td" )
            .attr( "class", "data_code" )
            .text( option => option.value );

        rows.append( "td" )
            .text( option => option.label );
    } );
}
