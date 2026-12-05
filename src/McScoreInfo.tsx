import { CircleHelp } from "lucide-react";
import type { Player } from "./data";
import { mcPartLabels, mcParts, mcWeights, mcWeighted } from "./mc-scores";
import { scoreText } from "./ui";

/**
 * Explicação da nota MC (IA explicável): mostra de onde vem o número, com
 * os componentes e pesos quando o jogador foi analisado pela equipe.
 * Usa <details>, que já é acessível por teclado e leitor de tela.
 */
export function McScoreInfo({ player }: { player?: Player }) {
  const parts = player ? mcParts[player.id] : undefined;
  const total = mcWeights.tactical + mcWeights.quality + mcWeights.project;
  return (
    <details className="mc-info">
      <summary>
        <CircleHelp size={15} aria-hidden="true" />
        Como a nota MC é calculada?
      </summary>
      <div className="mc-info-body">
        {parts && player ? (
          <>
            <p>
              A nota de {player.name} é a média ponderada de três critérios
              avaliados pela equipe, de 0 a 10:
            </p>
            <table>
              <caption className="visually-hidden">
                Composição da nota MC de {player.name}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Critério</th>
                  <th scope="col">Nota</th>
                  <th scope="col">Peso</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(mcWeights) as (keyof typeof mcWeights)[]).map(
                  (k) => (
                    <tr key={k}>
                      <th scope="row">{mcPartLabels[k]}</th>
                      <td>{scoreText(parts[k])}</td>
                      <td>{Math.round((mcWeights[k] / total) * 100)}%</td>
                    </tr>
                  ),
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Nota MC</th>
                  <td colSpan={2}>{scoreText(mcWeighted(parts))} de 10</td>
                </tr>
              </tfoot>
            </table>
          </>
        ) : (
          <p>
            É a nota da equipe Mercado em Campo para o desempenho do atleta na
            posição, de 0 a 10. Nos casos analisados em detalhe (Alerrandro,
            Thiago Maia e Mercado), ela combina encaixe na função (50%), nível
            esportivo (37,5%) e adequação ao projeto (12,5%).
          </p>
        )}
        <p>
          Orçamento e limite de estrangeiros não dão pontos: eles decidem quem
          pode entrar. Entre as opções possíveis, a maior nota é recomendada.
        </p>
      </div>
    </details>
  );
}
