import { Fragment } from 'react'
import { TOOL } from '../document/tool.ts'
import { useT } from '../i18n.ts'

function Links() {
  const { t } = useT()
  const links = [
    ['https://marllus.com/sobre', 'marllus.com/sobre'],
    ['https://github.com/marlluslustosa', 'GitHub'],
    ['https://orcid.org/0000-0003-2490-6870', 'ORCID'],
    ['http://lattes.cnpq.br/5163268610076256', t('Currículo Lattes', 'Lattes CV')],
    [TOOL.url, t('Código-fonte', 'Source code')],
  ]
  return links.map(([href, name], i) => <Fragment key={href}>{i ? ' · ' : null}<a href={href} target="_blank" rel="noreferrer">{name}</a></Fragment>)
}

/** Rodapé da página inicial. */
export function CreditLine() {
  const { t } = useT()
  return <footer className="credits">{t('Desenvolvido por', 'Developed by')} <b>Marllus Lustosa</b> · <Links /></footer>
}

/** Quem fez, na janela Sobre. */
export function Author() {
  const { t } = useT()
  return (
    <>
      <h3>{t('Desenvolvedor e contato', 'Developer and contact')}</h3>
      <div className="author">
        <img src="marllus.jpg" alt={t('Foto de Marllus Lustosa', 'Photo of Marllus Lustosa')} width="96" height="96" />
        <div>
          <p><b>Marllus Lustosa</b></p>
          <p>{t('Doutorando do Programa de Pós-Graduação em Educação Brasileira da Universidade Federal do Ceará (UFC), no eixo de Avaliação Institucional. Mestre em Políticas Públicas e Gestão da Educação Superior (UFC) e bacharel em Ciência da Computação (UFPI). Analista de TI na UFC e professor de Auditoria de Sistemas na especialização em Auditoria da FEAAC/UFC.', 'PhD student in Brazilian Education at the Federal University of Ceará (UFC), Brazil, in the area of institutional evaluation. Master in Public Policy and Higher Education Management (UFC) and bachelor in Computer Science (UFPI). IT analyst at UFC and lecturer in Systems Auditing in its graduate program in Auditing.')}</p>
          <p><Links /></p>
        </div>
      </div>
    </>
  )
}
