<script setup>
// 頁尾：來源、著作權、非官方聲明與侵權下架聯絡方式（只用 GitHub Issues，不放 email）
// data 為 buildProfile 產生的檢視，documents 列出此檢視用到的所有來源文件
import { ExternalLink, TriangleAlert } from '@lucide/vue';

defineProps({
  data: { type: Object, required: true },
});

const TAICS_PUBLISHING_URL = 'https://www.taics.org.tw/Publishing.aspx';
const ISSUES_URL = 'https://github.com/gilbertchiao/taics-ts-0014/issues';
</script>

<template>
  <footer class="site-footer">
    <p class="disclaimer">
      <TriangleAlert :size="20" aria-hidden="true" />
      <span>
        本站為<strong>非官方</strong>的閱讀輔助工具，與台灣資通產業標準協會 (TAICS)
        及主管機關無隸屬關係。內容以官方發布之文件為準。
      </span>
    </p>

    <dl>
      <div>
        <dt>內容出處</dt>
        <dd>
          <span v-for="doc in data.documents" :key="doc.docId" class="document">
            {{ doc.docId }} {{ doc.version }}《{{ doc.title }}》
          </span>
          {{ data.documents[0].publisher }}。
          <a :href="TAICS_PUBLISHING_URL" target="_blank" rel="noopener noreferrer">
            TAICS 出版資訊
            <ExternalLink :size="15" aria-hidden="true" />
          </a>
        </dd>
      </div>
      <div>
        <dt>著作權</dt>
        <dd>{{ data.copyright }}本站僅為方便查閱而節錄條文，未修改原文內容。</dd>
      </div>
      <div>
        <dt>侵權告知</dt>
        <dd>
          若本站內容有侵權疑慮，請透過
          <a :href="ISSUES_URL" target="_blank" rel="noopener noreferrer">
            GitHub Issues
            <ExternalLink :size="15" aria-hidden="true" />
          </a>
          告知，將儘速下架。
        </dd>
      </div>
      <div>
        <dt>來源確認</dt>
        <dd>
          條文由官方 PDF 擷取，檔案 SHA-256：
          <span v-for="doc in data.documents" :key="doc.docId" class="document">
            {{ doc.docId }}　<code>{{ doc.source.sha256 }}</code>
          </span>
        </dd>
      </div>
    </dl>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: 2rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
  color: var(--ink-soft);
  font-size: 0.92rem;
}

.disclaimer {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
  color: var(--ink);
}
.disclaimer svg {
  flex: none;
  margin-top: 0.25rem;
}

dl {
  display: grid;
  gap: 0.5rem;
  margin: 0;
}
dl > div {
  display: grid;
  grid-template-columns: 5.5rem 1fr;
  gap: 0.75rem;
}
dt {
  font-weight: 700;
  color: var(--ink);
}
dd {
  margin: 0;
}

a {
  white-space: nowrap;
}
a svg {
  vertical-align: -0.1em;
}

/* 多份來源文件各佔一行 */
.document {
  display: block;
}

code {
  font-family: var(--font-mono);
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}

@media (max-width: 40rem) {
  dl > div {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
</style>
