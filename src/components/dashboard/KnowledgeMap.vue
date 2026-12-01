<script setup>
import AppIcon from '../common/AppIcon.vue'
defineProps({
  chapters: { type: Array, default: () => [] },
  tags: { type: Array, default: () => [] },
  counts: { type: Object, default: () => ({ chapters: {}, tags: {} }) },
  query: { type: String, default: '' },
  searchResults: {
    type: Object,
    default: () => ({ chapters: [], tags: [], questions: [] }),
  },
})
defineEmits([
  'update:query',
  'selectChapter',
  'selectTag',
  'createChapter',
  'createTag',
  'openQuestion',
])
</script>
<template>
  <section class="knowledge-map">
    <header class="panel-head">
      <div>
        <h2>我的知识地图</h2>
        <p>全部章节与标签，找到你想回看的那道题。</p>
      </div>
      <button type="button" class="text-button" @click="$emit('createChapter')">
        管理章节
      </button>
    </header>
    <div class="knowledge-search">
      <AppIcon name="search" /><input
        :value="query"
        aria-label="搜索章节、标签或题目名称"
        placeholder="搜索章节、标签或题目名称"
        maxlength="100"
        @input="$emit('update:query', $event.target.value)"
      />
    </div>
    <section class="directory-section">
      <div class="directory-label">
        <h3>
          <AppIcon name="folder" />全部章节
          <span>{{
            query.trim() ? searchResults.chapters.length : chapters.length
          }}</span>
        </h3>
        <button
          type="button"
          class="text-button"
          @click="$emit('createChapter')"
        >
          ＋ 新建
        </button>
      </div>
      <div class="chapter-tiles">
        <button
          v-for="(chapter, index) in query.trim()
            ? searchResults.chapters
            : chapters"
          :key="chapter.id"
          class="chapter-tile"
          type="button"
          :title="`${chapter.courseName} / ${chapter.name}`"
          @click="$emit('selectChapter', chapter.id)"
        >
          <span class="chapter-symbol" :class="`color-${index % 4}`"
            ><AppIcon name="folder" :size="22" /></span
          ><span class="chapter-name"
            ><b>{{ chapter.name }}</b
            ><small
              >{{ chapter.courseName }} ·
              {{ counts.chapters[chapter.id] ?? '—' }} 题</small
            ></span
          ><AppIcon name="chevron" :size="14" />
        </button>
      </div>
      <p
        v-if="!(query.trim() ? searchResults.chapters : chapters).length"
        class="muted"
      >
        {{
          query.trim() ? '没有匹配章节。' : '还没有章节，可以从新建章节开始。'
        }}
      </p>
    </section>
    <section class="directory-section tags-section">
      <div class="directory-label">
        <h3>
          # 全部标签
          <span>{{
            query.trim() ? searchResults.tags.length : tags.length
          }}</span>
        </h3>
        <button type="button" class="text-button" @click="$emit('createTag')">
          ＋ 新建标签
        </button>
      </div>
      <div class="tag-cloud">
        <button
          v-for="(tag, index) in query.trim() ? searchResults.tags : tags"
          :key="tag.id"
          type="button"
          class="tag-cloud-item"
          :class="`color-${index % 4}`"
          @click="$emit('selectTag', tag.id)"
        >
          # {{ tag.name }} <span>{{ counts.tags[tag.id] ?? '—' }}</span>
        </button>
      </div>
      <p
        v-if="!(query.trim() ? searchResults.tags : tags).length"
        class="muted"
      >
        {{ query.trim() ? '没有匹配标签。' : '还没有标签，点击上方新建。' }}
      </p>
    </section>
    <section v-if="query.trim()" class="directory-section tags-section">
      <h3>
        题目名称 <span>{{ searchResults.questions.length }}</span>
      </h3>
      <div
        v-for="question in searchResults.questions"
        :key="question.id"
        class="search-question"
      >
        <button
          type="button"
          class="text-button"
          @click="$emit('openQuestion', question.id)"
        >
          {{ question.title }}
        </button>
      </div>
      <p v-if="!searchResults.questions.length" class="muted">
        没有匹配的题目名称。
      </p>
    </section>
  </section>
</template>
<style scoped>
.knowledge-map {
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-card);
  box-shadow: var(--cr-shadow-card);
  overflow: hidden;
}
.panel-head {
  padding: 22px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.panel-head p {
  font-size: 14px;
  color: var(--cr-muted);
  margin: 4px 0 0;
}
.text-button {
  border: 0;
  background: none;
  color: var(--cr-primary);
  font-size: 14px;
  padding: 4px;
  flex-shrink: 0;
}
.knowledge-search {
  position: relative;
  margin: 0 24px 22px;
}
.knowledge-search > svg {
  position: absolute;
  left: 13px;
  top: 14px;
  color: var(--cr-muted);
}
.knowledge-search input {
  width: 100%;
  height: 46px;
  padding-left: 40px;
  font-size: 14px;
  background: #fafbfe;
}
.directory-section {
  padding: 0 24px 24px;
}
.directory-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 13px;
  gap: 8px;
}
.directory-section h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--cr-muted);
  font-size: 14px;
}
.directory-section h3 span {
  font-size: 12px;
  font-weight: 400;
}
.chapter-tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 11px;
}
.chapter-tile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 13px;
  border: 1px solid var(--cr-border);
  background: #fff;
  border-radius: 11px;
  text-align: left;
  min-width: 0;
  transition: transform 0.18s;
}
.chapter-tile:hover {
  border-color: #c6b9e9;
  background: #fcfbff;
  transform: translateY(-2px);
}
.chapter-symbol {
  width: 38px;
  height: 40px;
  display: grid;
  place-items: center;
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
  border-radius: 10px;
  flex-shrink: 0;
}
.chapter-name {
  min-width: 0;
  flex: 1;
}
.chapter-name b {
  display: block;
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.chapter-name small {
  display: block;
  color: var(--cr-muted);
  font-size: 12px;
  margin-top: 3px;
}
.chapter-tile > svg {
  color: #b4b8c8;
}
.tags-section {
  border-top: 1px solid var(--cr-border);
  padding-top: 20px;
}
.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}
.tag-cloud-item {
  border: 1px solid #e8e0f4;
  background: var(--cr-primary-soft);
  color: #7960a1;
  border-radius: 7px;
  padding: 6px 12px;
  font-size: 14px;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.tag-cloud-item span {
  margin-left: 7px;
  font-size: 12px;
}
.color-1 {
  background: #edf7f2;
  color: #4d846c;
}
.color-2 {
  background: #fbf4e9;
  color: #9e793c;
}
.color-3 {
  background: #eff3fb;
  color: #647fac;
}
.search-question {
  padding: 10px 0;
  border-bottom: 1px solid var(--cr-border);
}
.search-question button {
  text-align: left;
  overflow-wrap: anywhere;
}
.directory-section > p {
  font-size: 14px;
  margin-bottom: 0;
}
@media (min-width: 768px) and (max-width: 1199px) {
  .chapter-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
  .panel-head {
    padding: 20px 17px;
    align-items: flex-start;
  }
  .panel-head p {
    font-size: 12px;
  }
  .knowledge-search {
    margin: 0 17px 20px;
  }
  .directory-section {
    padding-left: 17px;
    padding-right: 17px;
  }
  .chapter-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .chapter-tile {
    padding: 12px 9px;
    gap: 7px;
    align-items: flex-start;
  }
  .chapter-symbol {
    width: 28px;
    height: 31px;
  }
  .chapter-name b {
    font-size: 14px;
  }
  .chapter-name small {
    font-size: 12px;
  }
  .chapter-tile > svg {
    display: none;
  }
  .tag-cloud {
    gap: 7px;
  }
  .tag-cloud-item {
    padding: 5px 9px;
  }
}
</style>
