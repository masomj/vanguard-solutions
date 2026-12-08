<template>
  <section class="py-20 lg:py-28 border-t border-border" aria-labelledby="bespoke-heading">
    <div class="wrap">
      <div class="max-w-3xl mb-10">
        <p class="label text-accent mb-4">{{ t('home.bespoke.kicker') }}</p>
        <h2 id="bespoke-heading" class="text-[clamp(2rem,10.5vw,3rem)] sm:text-6xl mb-5">{{ t('home.bespoke.heading') }}</h2>
        <p class="text-ink-soft mt-0 mb-4">{{ t('home.bespoke.p1') }}</p>
        <p class="text-ink-soft m-0">{{ t('home.bespoke.p2') }}</p>
      </div>

      <RuledGrid :items="items" :columns="4" numbered />

      <div class="max-w-3xl mt-12">
        <h3 class="text-2xl mt-0 mb-3">{{ t('home.bespoke.publicHeading') }}</h3>
        <p class="text-ink-soft mt-0 mb-8">{{ t('home.bespoke.publicBody') }}</p>
        <div class="flex flex-wrap items-center gap-x-8 gap-y-4">
          <BaseButton to="/contact">{{ t('home.bespoke.cta') }}</BaseButton>
          <router-link to="/services/bespoke-software" class="font-semibold text-ink">{{ t('home.bespoke.link') }}</router-link>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RuledGrid from '../shared/RuledGrid.vue'
import BaseButton from '../shared/BaseButton.vue'

const { t, tm } = useI18n()

const items = computed(() => tm('home.bespoke.items') as { title: string; description: string }[])
</script>
