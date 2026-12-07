const { createApp } = Vue;
createApp({
  data() {
    return {
      store: null, page: 'stock', message: '', busy: false,
      search: '', category: '', lowOnly: false, dueOnly: false,
      current: 0, quantity: 1, draft: null, count: {}, product: {}, sizeText: '',
      profile: {}, feedback: { type: 'Feedback', message: '' },
      sale: { i: 0, quantity: 1, price: 0 },
      vendors: ['Sysco', 'The Red Pheonix', 'DaVinci', 'The Republic of Tea'],
      navigation: [['stock', 'Stock'], ['orders', 'My Orders'], ['catalog', 'Product catalog'], ['sales', 'Sales'], ['reports', 'Reports'], ['profile', 'My profile']],
      profileGroups: [
        { title: 'Retailer contact', fields: [['name', 'Full name'], ['role', 'Role or job title'], ['email', 'Work email'], ['phone', 'Contact phone']] },
        { title: 'Store details', fields: [['store', 'Store name'], ['type', 'Type of store'], ['website', 'Website'], ['location', 'Branch name or store code']] },
        { title: 'Delivery details', fields: [['recipient', 'Receiving contact'], ['address', 'Street address and suite'], ['city', 'City'], ['region', 'State or region'], ['postal', 'Postal code'], ['country', 'Country'], ['instructions', 'Delivery hours and instructions']] },
        { title: 'Purchasing details', fields: [['billing', 'Billing email'], ['reference', 'Internal purchase reference']] }
      ]
    };
  },
  computed: {
    selected() { return this.store.items[this.current]; },
    lowCount() { return this.store.items.filter(p => p.shelf <= p.alert).length; },
    categories() { return [...new Set(this.store.items.map(p => p.category))].sort(); },
    matching() {
      return this.store.items.map((p, i) => ({ p, i })).filter(({ p }) => p.name.toLowerCase().includes(this.search.trim().toLowerCase()));
    },
    filtered() {
      return this.matching.filter(({ p }) => (!this.lowOnly || p.shelf <= p.alert) && (!this.dueOnly || this.due(p)));
    },
    catalog() { return this.matching.filter(({ p }) => !this.category || p.category === this.category); },
    validQuantity() { return Number.isInteger(this.quantity) && this.quantity > 0 && this.quantity <= 100000; },
    offers() {
      return this.vendors.map((name, i) => {
        const unit = Math.round(this.selected.price * [1, .96, .97, 1.02][i] * 100) / 100;
        const delivery = [8, 5, 0, 4][i];
        return { name, unit, delivery, total: Math.round((unit * this.quantity + delivery) * 100) / 100 };
      });
    },
    delivery() {
      const p = this.store.profile;
      return ['store', 'recipient', 'address', 'city', 'region', 'postal', 'country', 'instructions'].map(key => p[key]).filter(Boolean).join(' · ') || 'Add delivery details in My profile.';
    },
    salesReport() {
      const groups = new Map();
      for (const sale of this.store.sales) {
        const row = groups.get(sale.i) || { name: sale.name, quantity: 0, total: 0 };
        row.quantity += sale.quantity;
        row.total += sale.total;
        groups.set(sale.i, row);
      }
      return [...groups.values()].sort((a, b) => b.quantity - a.quantity);
    }
  },
  methods: {
    money(n) { return Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' }); },
    day() { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000; },
    due(p) { return p.lastReview == null || this.day() - p.lastReview >= (p.interval ?? (p.category === 'Bakery' ? 1 : 7)); },
    pending(i) { return this.store.orders.reduce((n, o) => n + (o.i === i && !o.received ? o.qty : 0), 0); },
    async load() {
      const response = await fetch('/api/store');
      if (!response.ok) throw new Error('Could not load your store. Check the server and MongoDB.');
      this.store = await response.json();
    },
    // Work on a copy. The UI receives the new state only after a successful save.
    // A revision conflict reloads the store and requires the user to repeat the action.
    async update(change) {
      if (this.busy) return false;
      this.busy = true;
      this.message = '';
      try {
        const next = JSON.parse(JSON.stringify(this.store));
        change(next);
        const response = await fetch('/api/store', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        this.store = result;
        this.message = 'Changes saved.';
        return true;
      } catch (error) {
        this.message = error.message;
        try { await this.load(); } catch { this.message += ' Refresh before retrying.'; }
        return false;
      } finally { this.busy = false; }
    },
    compare(i) { this.current = i; this.quantity = Math.max(1, this.selected.target - this.selected.shelf - this.pending(i)); this.page = 'compare'; },
    editCount(i) {
      this.current = i;
      this.count = { shelf: this.selected.shelf, target: this.selected.target, interval: this.selected.interval ?? (this.selected.category === 'Bakery' ? 1 : 7) };
      this.page = 'count';
    },
    async saveCount() {
      if (await this.update(s => Object.assign(s.items[this.current], this.count, { lastReview: this.day() }))) this.compare(this.current);
    },
    async confirmOrder() {
      if (!this.validQuantity) return;
      const order = { id: crypto.randomUUID(), i: this.current, qty: this.quantity, supplier: this.draft.name, total: this.draft.total, deliveryDetails: this.delivery, created: new Date().toISOString(), received: false };
      if (await this.update(s => { s.orders.unshift(order); s.items[this.current].lastReview = this.day(); })) this.page = 'orders';
    },
    async receive(id) {
      await this.update(s => {
        const order = s.orders.find(o => o.id === id);
        if (order.received) return;
        s.items[order.i].shelf += order.qty;
        order.received = true;
      });
    },
    toggleSize(i, size, checked) {
      return this.update(s => { const choices = new Set(s.items[i].checkedSizes || []); checked ? choices.add(size) : choices.delete(size); s.items[i].checkedSizes = [...choices]; });
    },
    newProduct() {
      this.product = { name: '', unit: 'boxes', category: 'Other', spec: '', shelf: 0, alert: 5, target: 10, price: 0 }; this.sizeText = ''; this.page = 'add';
    },
    async addProduct() {
      const product = { ...this.product, sizes: [...new Set(this.sizeText.split(',').map(s => s.trim()).filter(Boolean))] };
      if (await this.update(s => s.items.push(product))) this.page = 'stock';
    },
    async recordSale() {
      if (await this.update(s => {
        const p = s.items[this.sale.i];
        if (!Number.isInteger(this.sale.quantity) || this.sale.quantity < 1 || this.sale.quantity > p.shelf) throw new Error('Enter a whole quantity within available stock.');
        if (!Number.isFinite(this.sale.price) || this.sale.price < 0) throw new Error('Enter a valid selling price.');
        p.shelf -= this.sale.quantity;
        s.sales.unshift({ ...this.sale, id: crypto.randomUUID(), name: p.name, total: Math.round(this.sale.price * this.sale.quantity * 100) / 100, created: new Date().toISOString(), payment: 'simulated' });
      })) { this.sale.quantity = 1; this.page = 'reports'; }
    },
    applyTheme() {
      const preference = this.store.profile.theme || 'Automatic';
      document.documentElement.dataset.dark = preference === 'Dark' || (preference === 'Automatic' && matchMedia('(prefers-color-scheme: dark)').matches);
    },
    async saveProfile() { if (await this.update(s => s.profile = { ...this.profile })) this.applyTheme(); },
    async saveFeedback() {
      if (!this.feedback.message.trim()) return;
      if (await this.update(s => s.messages.unshift({ ...this.feedback, date: new Date().toISOString() }))) this.feedback.message = '';
    }
  },
  async mounted() {
    try {
      await this.load();
      this.profile = { theme: 'Automatic', ...this.store.profile };
      this.lowOnly = !!this.profile.lowDefault;
      this.applyTheme();
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.applyTheme());
      const routes = { 'catalog.html': 'catalog', 'reports.html': 'reports', 'profile.html': 'profile' };
      this.page = routes[location.pathname.split('/').pop()] || 'stock';
      if (location.hash === '#orders') this.page = 'orders';
    } catch (error) { this.message = error.message; }
  }
}).mount('#app');
