// Dibujar con Claude: el conector MCP de eUML (app.euml.dev/mcp) y el prompt que le dice a Claude en qué diagrama
// trabajar. Desde el hub, el botón principal crea un diagrama en blanco, copia el prompt que apunta a él y abre el
// editor; desde el editor, el prompt apunta al diagrama abierto. El editor se actualiza solo cuando Claude guarda.
import { useState, type CSSProperties } from 'react';
import { Ic } from '../icons';
import { Dialog } from './CloudUI';
import { t } from '../i18n';

/** La URL que se pega en Claude como conector personalizado. */
export const connectorUrl = () => `${location.origin}/mcp`;

export interface Target { id: string; title: string }

/** Dónde se usa: Claude en el navegador o la app (conector) o Claude Code en la terminal (servidor MCP). */
type Where = 'connector' | 'terminal';
const WHERE_KEY = 'euml.claude.where';
/** El comando que agrega el servidor en Claude Code; al usarlo por primera vez, /mcp abre el navegador para entrar. */
export const terminalCommand = () => `claude mcp add --transport http euml ${connectorUrl()}`;

/** El prompt completo. Termina abierto para que la persona escriba ahí lo que quiere dibujar. */
export function claudePrompt(d: Target) {
  const link = `${location.origin}/?d=${d.id}`;
  return [
    t('Usa el conector de eUML para dibujar en mi diagrama «{0}».', d.title || t('Sin título')),
    t('Diagrama: {0} (id {1})', link, d.id),
    '',
    t('1. Lee la notación con get_notation y el diagrama con get_diagram.'),
    t('2. Guarda con update_diagram en ese mismo diagrama, sin crear uno nuevo; mándalo completo cada vez.'),
    t('3. Acomoda los elementos con x y y, de izquierda a derecha, y agrupa con zonas lo que corre junto.'),
    t('4. Lo tengo abierto en el editor de eUML: se actualiza solo cada vez que guardas.'),
    '',
    t('Lo que quiero dibujar: '),
  ].join('\n');
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/**
 * target: el diagrama del editor. Sin él (en el hub), `start` crea el diagrama y devuelve a dónde va el prompt;
 * después de copiarlo se abre el editor.
 */
export function ClaudeDialog({ target, start, onClose }: { target?: Target; start?: () => (Target & { open: () => void }) | null; onClose: () => void }) {
  const [copied, setCopied] = useState<'url' | 'prompt' | null>(null);
  const [err, setErr] = useState('');
  // Lo último que se eligió en este navegador.
  const [where, setWhereState] = useState<Where>(() => { try { return localStorage.getItem(WHERE_KEY) === 'terminal' ? 'terminal' : 'connector'; } catch { return 'connector'; } });
  const setWhere = (w: Where) => { setWhereState(w); setCopied(null); try { localStorage.setItem(WHERE_KEY, w); } catch { /* nada */ } };
  const term = where === 'terminal';
  const flash = (k: 'url' | 'prompt') => { setCopied(k); setTimeout(() => setCopied((c) => (c === k ? null : c)), 1800); };
  const preview = claudePrompt(target ?? { id: '…', title: t('Diagrama nuevo') });

  const copyUrl = async () => { if (await copyText(term ? terminalCommand() : connectorUrl())) flash('url'); else setErr(t('No se pudo copiar; selecciona la dirección y cópiala a mano.')); };
  const copyPrompt = async () => {
    setErr('');
    if (target) { if (await copyText(claudePrompt(target))) flash('prompt'); else setErr(t('No se pudo copiar el prompt.')); return; }
    const made = start?.();
    if (!made) return;
    await copyText(claudePrompt(made));
    flash('prompt');
    made.open();
  };

  return (
    <Dialog onClose={onClose} label={t('Dibujar con Claude')}>
      <span className="kick">{t('Conector MCP')}</span>
      {/* El título y, en su misma línea a la derecha, dónde se usa Claude. */}
      <div className="chead">
        <h2>{t('Dibujar con Claude')}</h2>
        <div className="ctabs fit" role="group" aria-label={t('Dónde usas Claude')} style={{ '--i': term ? 1 : 0 } as CSSProperties}>
          <button type="button" aria-pressed={!term} onClick={() => setWhere('connector')}>{t('Conector')}</button>
          <button type="button" aria-pressed={term} onClick={() => setWhere('terminal')}>{t('Terminal')}</button>
        </div>
      </div>
      <p>{target
        ? t('Claude lee y edita este diagrama desde el chat. Lo ves cambiar aquí mismo, sin recargar.')
        : t('Conecta eUML a Claude una vez y pídele diagramas con tus palabras. Los guarda en tu cuenta y los ves en el editor.')}</p>

      {/* Al cambiar de pestaña los pasos entran deslizándose desde el lado de la pestaña elegida. */}
      <ol key={where} className={term ? 'cclaude slide-l' : 'cclaude slide-r'}>
        {term ? (
          <li>
            <b>{t('Agrega el servidor MCP en Claude Code')}</b>
            <small>{t('Corre este comando en tu terminal. Después, dentro de Claude Code, escribe /mcp, elige euml y entra con tu cuenta de eUML para aprobar el acceso.')}</small>
            <span className="cclaude-url">
              <code className="cmd">{terminalCommand()}</code>
              <button type="button" className="cbtn sm ghost" onClick={copyUrl}><Ic k={copied === 'url' ? 'check' : 'copy'} />{copied === 'url' ? t('Copiado') : t('Copiar')}</button>
            </span>
            <small>{t('Agrega --scope user para tenerlo en todos tus proyectos.')}</small>
          </li>
        ) : (
          <li>
            <b>{t('Agrega el conector en Claude')}</b>
            <small>{t('En Configuración, Conectores, Agregar conector personalizado. Pega esta dirección; Claude te pedirá entrar con tu cuenta de eUML y aprobar el acceso.')}</small>
            <span className="cclaude-url">
              <code>{connectorUrl()}</code>
              <button type="button" className="cbtn sm ghost" onClick={copyUrl}><Ic k={copied === 'url' ? 'check' : 'copy'} />{copied === 'url' ? t('Copiada') : t('Copiar')}</button>
            </span>
          </li>
        )}
        <li>
          <b>{term ? t('Pega el prompt en Claude Code') : t('Pega el prompt en un chat')}</b>
          <small>{target
            ? t('Ya dice a qué diagrama moverle. Al pegarlo, escribe al final lo que quieres dibujar o cambiar.')
            : t('Se crea un diagrama en blanco, el prompt apunta a él y se abre el editor. Pega el prompt en Claude y escribe al final lo que quieres dibujar.')}</small>
          <pre className="cclaude-prompt" aria-label={t('Vista previa del prompt')}>{preview}</pre>
        </li>
      </ol>

      {err && <div className="cmsg err" role="alert">{err}</div>}
      <div className="crow end">
        <button type="button" className="cbtn" onClick={copyPrompt}>
          <Ic k={copied === 'prompt' ? 'check' : 'copy'} />
          {copied === 'prompt' ? t('Prompt copiado') : target ? t('Copiar prompt') : t('Copiar y abrir el editor')}
        </button>
      </div>
    </Dialog>
  );
}
