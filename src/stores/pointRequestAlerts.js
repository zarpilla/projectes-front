import { defineStore } from 'pinia'
import service from '@/service/index'

// The red counter of «Poblacions i rutes» and of its tab «Consulta i
// autorització nou punt d'entrega» (issues/490, Joel): the requests for a new
// delivery point that the office hasn't approved or rejected yet, each one
// once. It stays until each is decided (GET delivery-point-requests/pending).
export const usePointRequestAlerts = defineStore('pointRequestAlerts', {
  state: () => ({ count: 0, loadedAt: 0 }),
  getters: {
    title: state =>
      state.count
        ? `${state.count} ${state.count === 1 ? "consulta de punt d'entrega per aprovar o rebutjar" : "consultes de punt d'entrega per aprovar o rebutjar"}`
        : ''
  },
  actions: {
    async refresh () {
      try {
        const { data } = await service({ requiresAuth: true }).get('delivery-point-requests/pending')
        this.count = Number(data && data.count) || 0
        this.loadedAt = Date.now()
      } catch {
        // no counter when it cannot be worked out
      }
    }
  }
})
