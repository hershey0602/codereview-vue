<script setup>
defineProps({
  name: { type: String, default: 'code' },
  size: { type: [Number, String], default: 18 },
})
const paths = {
  home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  book: 'M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z M4 16a3 3 0 0 1 3-3h13 M8 7h7',
  clock: 'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
  chart: 'M4 3v18h17 M8 16v-5 M13 16V7 M18 16V8',
  plus: 'M12 5v14 M5 12h14',
  search: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M16 16l5 5',
  backup: 'M12 3v12 m-4-4 4 4 4-4 M5 15v6h14v-6',
  code: 'm8 7-5 5 5 5 m8-10 5 5-5 5 m-3-13-2 16',
  folder: 'M3 7V4h7l2 3h9v13H3z',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  close: 'm6 6 12 12 M18 6 6 18',
  chevron: 'm9 5 7 7-7 7',
  tag: 'M20 13 11 22 2 13V4h9z M7 8h.01',
  check: 'm5 12 4 4L19 6',
}
</script>
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name] || paths.code" />
  </svg>
</template>
