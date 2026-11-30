/**
 * @file Ponto de entrada da página Explorar.
 *
 * Segue o pipeline de visualização: carregar os dados → preparar o que é comum às vistas →
 * desenhar as vistas → subscrever as alterações do estado partilhado (state/store.js).
 * As vistas fazem as suas próprias agregações; este módulo apenas as coordena.
 */

import { DEBUG } from "../config/mode.js";
import { countryNamesOf, loadExploreData, loadMapContext, loadRegionData } from "../query/load.js";
import { events, state } from "../state/store.js";
import { stateFromUrl } from "../state/url.js";
import { drawDetails, updateDetails } from "../views/explore/details.js";
import { drawFilters, updateFilters } from "../views/explore/filters.js";
import { drawFlows, updateFlows } from "../views/explore/flows.js";
import { drawMap, highlightOnMap, updateMap } from "../views/explore/map.js";
import { drawProfile, updateProfile } from "../views/explore/profile.js";
import { drawSeasonality, updateSeasonality } from "../views/explore/seasonality.js";
import { drawTimeline, updateTimeline } from "../views/explore/timeline.js";

// Em modo debug (config/mode.js), destaca as caixas do layout (ver o fim de explore.css).
// É aplicado antes do carregamento dos dados, para o layout ser visível durante o carregamento
d3.select( "body" )
    .classed( "debug_layout", DEBUG );

// 1. Carregamento, em paralelo: fronteiras dos países, mobilidades e fronteiras das regiões, países de contexto
Promise.all( [ loadExploreData(), loadRegionData(), loadMapContext() ] )
    .then( ( [ topology, regionData, mapContext ] ) => {
        // 2. Preparação: nomes dos países e nomes de países e regiões num só Map, para os títulos dos gráficos
        // (os códigos não colidem: um país tem 2 caracteres, "PT", e uma região 5, "PT170")
        let countryNames = countryNamesOf( topology );
        let placeNames = new Map( [ ...countryNames, ...regionData.regionNames ] );
        let rows = regionData.rows;

        // Escolhas do endereço (ex.: explore.html?country=UK, a partir da página Conclusões), aplicadas
        // antes de desenhar. Não se emite "change": as vistas leem o estado quando são desenhadas
        Object.assign( state, stateFromUrl( window.location.search, countryNames ) );

        // 3. Desenho das vistas
        drawFilters( d3.select( "#filters" ) );
        drawMap( d3.select( "#map" ), topology, mapContext, rows, regionData.regionShapes );
        drawDetails( d3.select( "#details" ), countryNames, regionData );
        drawTimeline( d3.select( "#timeline" ), rows, placeNames );
        drawFlows( d3.select( "#flows" ), rows, countryNames );
        drawProfile( d3.select( "#profile" ), rows, placeNames );
        drawSeasonality( d3.select( "#seasonality" ), rows, placeNames );

        // 4. Interação: cada vista redesenha-se quando o estado muda (o sufixo do evento identifica a vista)
        events.on( "change.filters", updateFilters );
        events.on( "change.map", updateMap );
        events.on( "change.details", updateDetails );
        events.on( "change.timeline", updateTimeline );
        events.on( "change.flows", updateFlows );
        events.on( "change.profile", updateProfile );
        events.on( "change.seasonality", updateSeasonality );

        // Destaque no mapa de um local sob o rato na tabela do painel de detalhes
        events.on( "highlight.map", highlightOnMap );
    } )
    .catch( err => {
        console.log( err );
    } );
