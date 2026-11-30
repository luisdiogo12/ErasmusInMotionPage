/**
 * @file Modo de execução do site (normal ou debug).
 *
 * Em modo debug:
 * - a página Explorar destaca cada caixa do layout com uma cor e o seu nome (classe `debug_layout`, em explore.css);
 * - cada alteração ao estado partilhado é escrita na consola do browser.
 *
 * Este ficheiro define sempre `DEBUG = false`, que é o valor usado quando o site é servido por qualquer servidor.
 * O servidor de desenvolvimento (`cd src && uv run serve.py --debug`) responde a este mesmo caminho
 * (js/config/mode.js) com `DEBUG = true`, sem alterar o ficheiro.
 *
 * Não depende de nenhum outro módulo e pode ser importado por qualquer camada.
 */

/** @type {boolean} Indica se o site está em modo debug. */
export const DEBUG = false;
