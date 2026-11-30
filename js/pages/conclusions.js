/**
 * @file Ponto de entrada da página Conclusões.
 *
 * Define o conteúdo da página: um cartão por pergunta de investigação, em três grupos
 * (onde: espaço; quando: tempo; quem: perfil dos estudantes). Cada cartão tem a pergunta, a resposta curta,
 * uma explicação e uma ligação "Explore this →" que abre o explorador com as escolhas que mostram a resposta
 * (endereço gerado por state/url.js). Os cartões são desenhados por views/conclusions/cards.js.
 *
 * A página não carrega o CSV (36 MB): os números foram calculados em Python sobre o dataset do site
 * (data/processed/erasmus_HE_final_reducted.parquet) e confirmados no explorador.
 */

import { exploreLink } from "../state/url.js";
import { drawConclusionCards } from "../views/conclusions/cards.js";

/**
 * Grupos de perguntas e respetivos cartões. Cada cartão tem `question` (pergunta), `answer` (resposta curta),
 * `detail` (explicação) e `explore` (escolhas com que o explorador abre, com os nomes dos campos de state/store.js).
 */
const GROUPS = [
    {
        title: "Where",
        cards: [
            {
                question: "Which countries send and receive the most students?",
                answer: "France sends the most, Spain receives the most.",
                detail: "France sent 187,271 students and Spain received 188,766. Germany and Italy are among the top five in both directions.",
                explore: { metric: "sent" }
            },
            {
                question: "Which countries send more than they receive?",
                answer: "France, Germany, Türkiye and Italy send more; Portugal, Sweden, the UK and Norway receive more.",
                detail: "France has the largest deficit (77,735 more students sent than received) and Portugal the largest surplus (+24,242).",
                explore: { metric: "balance" }
            },
            {
                question: "Where do Portuguese students go, and is it reciprocal?",
                answer: "Mostly to Spain, Italy and Poland, but the flows are not balanced.",
                detail: "Portugal sent 6,693 students to Spain and received 14,003 from Spain: more than twice as many. With Italy and Poland it also receives more than it sends.",
                explore: { country: "PT", metric: "balance" }
            },
            {
                question: "Inside a country, are students concentrated in a few regions?",
                answer: "Yes: in Portugal, Lisbon and Porto receive two thirds of the students.",
                detail: "Of Portugal's 25 regions, the Lisbon and Porto metropolitan areas receive 66% of the incoming students and send 66% of the outgoing ones.",
                explore: { focus: "PT", metric: "received" }
            }
        ]
    },
    {
        title: "When",
        cards: [
            {
                question: "What did COVID-19 do to student mobility?",
                answer: "Mobility fell by 47% in 2020, then recovered.",
                detail: "From 287,317 students in 2019 to 152,763 in 2020. By 2023 it was back to 93% of the 2019 level.",
                explore: { metric: "sent" }
            },
            {
                question: "What happened to the United Kingdom after Brexit?",
                answer: "Its students almost stopped leaving.",
                detail: "The UK sent 14,205 students in 2019 and only 908 in 2023, after leaving the Erasmus+ programme. It still received 6,348 students in 2023.",
                explore: { country: "UK", metric: "sent" }
            },
            {
                question: "When in the year do mobilities start?",
                answer: "At the start of each semester.",
                detail: "52% of the students start between July and September and 33% between January and March. April to June is the quietest quarter (5%).",
                explore: { metric: "sent" }
            }
        ]
    },
    {
        title: "Who",
        cards: [
            {
                question: "Are there gender differences between fields of study?",
                answer: "Yes: 61% of the students are women, but not in every field.",
                detail: "Women are 82% of the students in Education and 75% in Arts and humanities, but only 40% in Engineering and 28% in ICT.",
                explore: { field: [ 6 ] }
            },
            {
                question: "Do destinations change with the field of study?",
                answer: "Spain is the first destination in almost every field.",
                detail: "The exception is Health and welfare, where Italy comes first (12,818 students, against 11,743 for Spain).",
                explore: { field: [ 9 ], metric: "received" }
            },
            {
                question: "How old are the students at each level?",
                answer: "Bachelor students are young; doctoral students are older.",
                detail: "88% of bachelor students are 18–23. In master's, 40% are 24–29, and in doctoral studies 59% are 24–29 and 35% are 30 or older.",
                explore: { educationLevel: [ 8 ] }
            },
            {
                question: "How many students have fewer opportunities?",
                answer: "About 12% (142,111 students).",
                detail: "Each country decides who has fewer opportunities with its own criteria, so the shares are not comparable between countries.",
                explore: { fewerOpportunities: [ "Yes" ] }
            }
        ]
    }
];

// Preparação: o endereço do explorador de cada cartão
let groups = GROUPS.map( group => ( {
    title: group.title,
    cards: group.cards.map( card => ( { ...card, href: exploreLink( card.explore ) } ) )
} ) );

// Desenho (o conteúdo é estático; não há dados a carregar)
drawConclusionCards( d3.select( "#conclusions_groups" ), groups );
