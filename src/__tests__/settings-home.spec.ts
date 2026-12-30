import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import HomeView from '../views/HomeView.vue'
import {
  batteryDevice,
  batteryNotifications,
  connectionButton,
  onlyA,
  openSettings,
} from './battery-fixture'

enableAutoUnmount(afterEach)

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
  vi.unstubAllGlobals()
})

it('apre le Impostazioni nello Sheet', async () => {
  const view = mount(HomeView, { attachTo: document.body })
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  const trigger = view.get('button[aria-label="Impostazioni"]')
  ;(trigger.element as HTMLButtonElement).focus()
  await trigger.trigger('click')
  await flushPromises()
  const dialog = document.querySelector('[role="dialog"]')!
  expect(dialog.textContent).toContain('Impostazioni')
  expect(dialog.contains(document.activeElement)).toBe(true)
  await new DOMWrapper(document.body).get('button[data-slot="sheet-close"]').trigger('click')
  await flushPromises()
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(document.activeElement).toBe(trigger.element)
  view.unmount()
})

const settingSwitch = (sheet: DOMWrapper<Element>, name: string) =>
  sheet.get<HTMLButtonElement>(`[role="switch"][aria-label="${name}"]`)

it('mantiene almeno un Driven Channel e ricorda la sua Inversion', async () => {
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  const a = settingSwitch(sheet, 'Motore A')
  const b = settingSwitch(sheet, 'Motore B')
  const c = settingSwitch(sheet, 'Motore C')
  const invertB = settingSwitch(sheet, 'Inverti motore B')
  const group = sheet.get('[role="group"][aria-labelledby="motors-label"]')
  expect(group.get(`#${group.attributes('aria-describedby')}`).text()).toBe(
    'Almeno un motore deve restare selezionato.',
  )
  expect(a.attributes('aria-checked')).toBe('true')
  expect(a.element.disabled).toBe(true)
  expect(b.attributes('aria-checked')).toBe('false')
  expect(c.attributes('aria-checked')).toBe('false')
  expect(invertB.element.disabled).toBe(true)
  expect(settingSwitch(sheet, 'Inverti motore C').element.disabled).toBe(true)
  await b.trigger('click')
  expect(a.element.disabled).toBe(false)
  await invertB.trigger('click')
  await b.trigger('click')
  expect(invertB.element.disabled).toBe(true)
  await b.trigger('click')
  expect(invertB.attributes('aria-checked')).toBe('true')
  await a.trigger('click')
  expect(a.attributes('aria-checked')).toBe('false')
  expect(b.element.disabled).toBe(true)
})

it('salva le impostazioni, consente le modifiche solo con la Locomotive ferma e applica Driven Channel, Inversion e Power', async () => {
  vi.useFakeTimers()
  const writes: string[] = []
  const device = batteryDevice(
    {
      properties: { write: true, writeWithoutResponse: false },
      writeValueWithResponse: async (v: Uint8Array) => {
        writes.push(new TextDecoder().decode(v))
      },
    },
    batteryNotifications(),
  )
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async () => device } })
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  await settingSwitch(sheet, 'Motore B').trigger('click')
  await settingSwitch(sheet, 'Motore A').trigger('click')
  await settingSwitch(sheet, 'Inverti motore B').trigger('click')
  await sheet.get('#min-power').setValue('100')
  await sheet.get('#min-power').trigger('blur')
  await sheet.get('#max-power').setValue('99')
  await sheet.get('#max-power').trigger('blur')
  expect((sheet.get('#max-power').element as HTMLInputElement).value).toBe('100')
  expect(sheet.get('[role="radiogroup"][aria-labelledby="remote-side-label"]').text()).toContain(
    'Lato del Remote',
  )
  await sheet.get('button[role="radio"][value="right"]').trigger('click')
  view.unmount()
  const reloaded = mount(HomeView, { attachTo: document.body })
  const reloadedSheet = await openSettings(reloaded)
  expect(settingSwitch(reloadedSheet, 'Motore A').attributes('aria-checked')).toBe('false')
  expect(settingSwitch(reloadedSheet, 'Motore B').attributes('aria-checked')).toBe('true')
  expect(settingSwitch(reloadedSheet, 'Inverti motore B').attributes('aria-checked')).toBe('true')
  expect((reloadedSheet.get('#min-power').element as HTMLInputElement).value).toBe('100')
  expect(reloadedSheet.get('button[role="radio"][value="right"]').attributes('aria-checked')).toBe(
    'true',
  )
  await connectionButton(reloaded, 'Battery Cube').trigger('click')
  await flushPromises()
  await reloaded.get('button[aria-label="Aumenta marcia"]').trigger('click')
  await vi.advanceTimersByTimeAsync(500)
  expect(writes).toEqual([
    'b',
    '+000a-055b+000c',
    '+000a-057b+000c',
    '+000a-060b+000c',
    '+000a-062b+000c',
    '+000a-064b+000c',
    '+000a-066b+000c',
  ])
  expect((reloadedSheet.get('fieldset[disabled]').element as HTMLFieldSetElement).disabled).toBe(
    true,
  )
  for (const control of reloadedSheet.findAll('[role="radio"], [role="switch"]')) {
    expect((control.element as HTMLButtonElement).disabled).toBe(true)
  }
  await settingSwitch(reloadedSheet, 'Motore A').trigger('click')
  await settingSwitch(reloadedSheet, 'Inverti motore B').trigger('click')
  expect(settingSwitch(reloadedSheet, 'Motore A').attributes('aria-checked')).toBe('false')
  expect(settingSwitch(reloadedSheet, 'Motore B').attributes('aria-checked')).toBe('true')
  expect(settingSwitch(reloadedSheet, 'Inverti motore B').attributes('aria-checked')).toBe('true')
  reloaded.unmount()
})

it('riporta la Power minima al limite dinamico quando si lascia il campo', async () => {
  vi.stubGlobal('navigator', {})
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  const max = sheet.get('#max-power')
  await max.setValue('100')
  await max.trigger('blur')
  const min = sheet.get('#min-power')
  await min.setValue('150')
  await min.trigger('blur')
  expect((min.element as HTMLInputElement).value).toBe('100')
  view.unmount()
})

it('riporta ai limiti fissi e dinamici e consente i pulsanti', async () => {
  vi.stubGlobal('navigator', {})
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  const edit = async (selector: string, value: string) => {
    const input = sheet.get(selector)
    await input.setValue(value)
    await input.trigger('blur')
    return (input.element as HTMLInputElement).value
  }
  expect(await edit('#min-power', '0')).toBe('55')
  expect(await edit('#max-power', '300')).toBe('255')
  expect(await edit('#min-power', '120')).toBe('120')
  expect(await edit('#max-power', '80')).toBe('120')
  expect(await edit('#inertia', '11')).toBe('10')
  expect(await edit('#inertia', '-1')).toBe('0')
  expect(await edit('#inertia', '')).toBe('0')
  await sheet.get('[aria-label="Aumenta Inerzia"]').trigger('pointerdown', { pointerType: 'mouse' })
  window.dispatchEvent(new Event('pointerup'))
  expect((sheet.get('#inertia').element as HTMLInputElement).value).toBe('0,5')
  await sheet.get('[aria-label="Diminuisci Inerzia"]').trigger('pointerdown', { pointerType: 'mouse' })
  window.dispatchEvent(new Event('pointerup'))
  expect((sheet.get('#inertia').element as HTMLInputElement).value).toBe('0')
  view.unmount()
})

it('ricarica la Power minima salvata non valida al default', async () => {
  vi.stubGlobal('navigator', {})
  localStorage.setItem('control-desk-settings', '{"minPower":30,"maxPower":200}')
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  expect((sheet.get('#min-power').element as HTMLInputElement).value).toBe('80')
  expect((sheet.get('#max-power').element as HTMLInputElement).value).toBe('200')
  view.unmount()
})

it('arrotonda e salva Inerzia con la virgola', async () => {
  vi.stubGlobal('navigator', {})
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  await sheet.get('#inertia').setValue('5,3')
  await sheet.get('#inertia').trigger('blur')
  expect((sheet.get('#inertia').element as HTMLInputElement).value).toBe('5,5')
  view.unmount()
  const reloaded = mount(HomeView, { attachTo: document.body })
  const reloadedSheet = await openSettings(reloaded)
  expect((reloadedSheet.get('#inertia').element as HTMLInputElement).value).toBe('5,5')
  reloaded.unmount()
})

it('imposta e ricarica Brake con limiti, passo e descrizioni accessibili', async () => {
  vi.stubGlobal('navigator', {})
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  const brake = sheet.get('#brake')
  const edit = async (value: string) => {
    await brake.setValue(value)
    await brake.trigger('blur')
    return (brake.element as HTMLInputElement).value
  }
  expect((brake.element as HTMLInputElement).value).toBe('1')
  expect(await edit('11')).toBe('10')
  expect(await edit('0')).toBe('0,5')
  expect(await edit('')).toBe('0,5')
  await sheet
    .get('[aria-label="Aumenta Freno"]')
    .trigger('pointerdown', { pointerType: 'mouse', pointerId: 1 })
  window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 1 }))
  expect((brake.element as HTMLInputElement).value).toBe('1')
  await sheet
    .get('[aria-label="Diminuisci Freno"]')
    .trigger('pointerdown', { pointerType: 'mouse', pointerId: 1 })
  window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 1 }))
  expect((brake.element as HTMLInputElement).value).toBe('0,5')
  expect(await edit('5,3')).toBe('5,5')
  for (const [selector, description] of [
    ['#inertia', 'Secondi per passare da fermo alla Power massima. 0 la disattiva.'],
    ['#brake', 'Secondi per passare dalla Power massima a fermo tenendo premuto Freno.'],
  ]) {
    const id = sheet.get(selector!).attributes('aria-describedby')!
    expect(document.getElementById(id)?.textContent?.trim()).toBe(description)
  }
  view.unmount()
  const reloaded = mount(HomeView, { attachTo: document.body })
  const reloadedSheet = await openSettings(reloaded)
  expect((reloadedSheet.get('#brake').element as HTMLInputElement).value).toBe('5,5')
  expect((reloadedSheet.get('#inertia').element as HTMLInputElement).value).toBe('2')
  reloaded.unmount()
})

it('applica Inerzia 0 immediatamente e Inerzia 5 alla guida successiva', async () => {
  vi.useFakeTimers()
  const writes: string[] = []
  const device = batteryDevice(
    {
      properties: { write: true },
      writeValueWithResponse: async (value: Uint8Array) => {
        writes.push(new TextDecoder().decode(value))
      },
    },
    batteryNotifications(),
  )
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async () => device } })
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  await sheet.get('#inertia').setValue('0')
  await sheet.get('#inertia').trigger('blur')
  await connectionButton(view, 'Battery Cube').trigger('click')
  await vi.advanceTimersByTimeAsync(0)
  for (let i = 0; i < 5; i++) await view.get('[aria-label="Aumenta marcia"]').trigger('click')
  await vi.advanceTimersByTimeAsync(0)
  expect(view.get('[data-testid="power"]').text()).toBe('Power 255')
  expect(writes[writes.length - 1]).toBe(onlyA('+255a'))
  expect(sheet.get('#inertia').element.closest('fieldset[disabled]')).not.toBeNull()
  await view
    .findAll('button')
    .find((button) => button.text() === 'Stop')!
    .trigger('click')
  await sheet.get('#inertia').setValue('5')
  await sheet.get('#inertia').trigger('blur')
  for (let i = 0; i < 5; i++) await view.get('[aria-label="Aumenta marcia"]').trigger('click')
  await vi.advanceTimersByTimeAsync(2500)
  expect(view.get('[data-testid="power"]').text()).toBe('Power 155')
  await vi.advanceTimersByTimeAsync(2500)
  expect(view.get('[data-testid="power"]').text()).toBe('Power 255')
  view.unmount()
})

it('mostra la Power fuori dalle regioni live e blocca le impostazioni durante la frenata', async () => {
  vi.useFakeTimers()
  const device = batteryDevice(
    { properties: { write: true }, writeValueWithResponse: async () => {} },
    batteryNotifications(),
  )
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async () => device } })
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  await connectionButton(view, 'Battery Cube').trigger('click')
  await vi.advanceTimersByTimeAsync(0)
  expect(sheet.find('fieldset[disabled]').exists()).toBe(false)
  await sheet.get('#inertia').setValue('8')
  for (let i = 0; i < 5; i++) await view.get('[aria-label="Aumenta marcia"]').trigger('click')
  expect((sheet.get('#inertia').element as HTMLInputElement).value).toBe('2')
  for (const selector of [
    '#min-power',
    '#max-power',
    '#inertia',
    '[aria-label="Aumenta Inerzia"]',
    '#brake',
    '[aria-label="Aumenta Freno"]',
  ]) {
    expect((sheet.get(selector).element as HTMLInputElement).disabled).toBe(true)
  }
  expect(sheet.get('[role="alert"]').text()).toContain(
    'Ferma la Locomotive per modificare le Impostazioni',
  )
  expect(sheet.find('fieldset[disabled]').exists()).toBe(true)
  await vi.advanceTimersByTimeAsync(1000)
  for (let i = 0; i < 5; i++) await view.get('[aria-label="Diminuisci marcia"]').trigger('click')
  const display = view.get('[data-testid="power"]')
  expect(display.text()).toBe('Power 155')
  expect(display.element.closest('output, [aria-live], [role="status"], [role="alert"]')).toBeNull()
  expect(sheet.find('fieldset[disabled]').exists()).toBe(true)
  expect(sheet.get('[role="alert"]').text()).toContain('Ferma la Locomotive')
  for (const control of sheet.findAll('[role="radio"], [role="switch"]')) {
    expect((control.element as HTMLButtonElement).disabled).toBe(true)
  }
  await vi.advanceTimersByTimeAsync(1000)
  await view.vm.$nextTick()
  expect(display.text()).toBe('Power 0')
  expect(sheet.find('fieldset[disabled]').exists()).toBe(false)
  expect(sheet.find('[role="alert"]').exists()).toBe(false)
  for (const control of sheet.findAll<HTMLButtonElement>('[role="radio"], [role="switch"]')) {
    expect(control.element.disabled).toBe(
      ['Motore A', 'Inverti motore B', 'Inverti motore C'].includes(
        control.attributes('aria-label') ?? '',
      ),
    )
  }
  view.unmount()
  vi.useRealTimers()
})

it('accoda solo la Power più recente se una scrittura è lenta', async () => {
  vi.useFakeTimers()
  const messages: string[] = []
  let finish!: () => void
  const blocked = new Promise<void>((resolve) => {
    finish = resolve
  })
  const device = batteryDevice(
    {
      properties: { write: true },
      writeValueWithResponse: (value: Uint8Array) => {
        const message = new TextDecoder().decode(value)
        messages.push(message)
        return message === '+055a+000b+000c' ? blocked : Promise.resolve()
      },
    },
    batteryNotifications(),
  )
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async () => device } })
  const view = mount(HomeView, { attachTo: document.body })
  await connectionButton(view, 'Battery Cube').trigger('click')
  await vi.advanceTimersByTimeAsync(0)
  for (let i = 0; i < 5; i++) await view.get('[aria-label="Aumenta marcia"]').trigger('click')
  await vi.advanceTimersByTimeAsync(500)
  expect(messages).toEqual(['b', '+055a+000b+000c'])
  finish()
  await vi.advanceTimersByTimeAsync(0)
  expect(messages).toEqual(['b', '+055a+000b+000c', '+105a+000b+000c'])
  await vi.advanceTimersByTimeAsync(100)
  expect(messages).toEqual(['b', '+055a+000b+000c', '+105a+000b+000c', '+115a+000b+000c'])
  await view
    .findAll('button')
    .find((button) => button.text() === 'Stop')!
    .trigger('click')
  await vi.advanceTimersByTimeAsync(0)
  expect(messages[messages.length - 1]).toBe('+000a+000b+000c')
  expect(view.get('[data-testid="power"]').text()).toBe('Power 0')
  await vi.advanceTimersByTimeAsync(1000)
  expect(messages[messages.length - 1]).toBe('+000a+000b+000c')
  view.unmount()
})

it.each(['schermo', 'Remote'])('guida due motori con Inversion da %s', async (source) => {
  vi.useFakeTimers()
  const writes: string[] = []
  const cube = batteryDevice(
    {
      properties: { write: true },
      writeValueWithResponse: async (bytes: Uint8Array) => {
        writes.push(new TextDecoder().decode(bytes))
      },
    },
    batteryNotifications(),
  )
  const characteristic = Object.assign(new EventTarget(), {
    value: new DataView(new ArrayBuffer(0)),
    startNotifications: async () => {},
    writeValueWithResponse: async () => {},
  })
  const remote = batteryDevice(characteristic, batteryNotifications())
  vi.stubGlobal('navigator', {
    bluetooth: {
      requestDevice: vi
        .fn<() => Promise<typeof cube | typeof remote>>()
        .mockResolvedValueOnce(cube)
        .mockResolvedValueOnce(remote),
    },
  })
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  await settingSwitch(sheet, 'Motore B').trigger('click')
  await settingSwitch(sheet, 'Inverti motore B').trigger('click')
  await connectionButton(view, 'Battery Cube').trigger('click')
  await flushPromises()
  const notify = (button: number) => {
    characteristic.value = new DataView(Uint8Array.from([5, 0, 0x45, 0, button]).buffer)
    characteristic.dispatchEvent(new Event('characteristicvaluechanged'))
  }
  if (source === 'Remote') {
    await connectionButton(view, 'Remote').trigger('click')
    await flushPromises()
    notify(1)
    notify(0)
  } else {
    await view.get('[aria-label="Aumenta marcia"]').trigger('click')
  }
  await vi.advanceTimersByTimeAsync(300)
  expect(writes).toEqual([
    'b',
    '+055a-055b+000c',
    '+065a-065b+000c',
    '+075a-075b+000c',
    '+080a-080b+000c',
  ])
  if (source === 'Remote') {
    notify(0x7f)
    await flushPromises()
  } else {
    const brake = view.get('[aria-label="Freno"]')
    await brake.trigger('pointerdown')
    await vi.advanceTimersByTimeAsync(200)
    await brake.trigger('pointerup')
    await view.get('[aria-label="Aumenta marcia"]').trigger('click')
    await flushPromises()
    await view
      .findAll('button')
      .find((button) => button.text() === 'Stop')!
      .trigger('click')
    await flushPromises()
  }
  expect(writes.slice(5)).toEqual(
    source === 'Remote'
      ? ['+000a+000b+000c']
      : ['+060a-060b+000c', '+000a+000b+000c', '+055a-055b+000c', '+000a+000b+000c'],
  )
})

it('azzera il Channel deselezionato anche quando la ripartenza sostituisce lo Stop in coda', async () => {
  vi.useFakeTimers()
  const writes: string[] = []
  let unblock!: () => void
  const blocked = new Promise<void>((resolve) => {
    unblock = resolve
  })
  const device = batteryDevice(
    {
      properties: { write: true },
      writeValueWithResponse: async (bytes: Uint8Array) => {
        writes.push(new TextDecoder().decode(bytes))
        if (writes.length === 2) await blocked
      },
    },
    batteryNotifications(),
  )
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async () => device } })
  const view = mount(HomeView, { attachTo: document.body })
  await connectionButton(view, 'Battery Cube').trigger('click')
  await flushPromises()
  const plus = view.get('[aria-label="Aumenta marcia"]')
  await plus.trigger('click')
  await view
    .findAll('button')
    .find((button) => button.text() === 'Stop')!
    .trigger('click')
  const sheet = await openSettings(view)
  await settingSwitch(sheet, 'Motore B').trigger('click')
  await settingSwitch(sheet, 'Motore A').trigger('click')
  await plus.trigger('click')
  expect(writes).toEqual(['b', '+055a+000b+000c'])
  unblock()
  await flushPromises()
  expect(writes).toEqual(['b', '+055a+000b+000c', '+000a+055b+000c'])
})

it('usa solo il lato Remote configurato', async () => {
  vi.useFakeTimers()
  const setup = mount(HomeView, { attachTo: document.body })
  const setupSheet = await openSettings(setup)
  await setupSheet.get('button[role="radio"][value="right"]').trigger('click')
  setup.unmount()
  const characteristic = new EventTarget() as EventTarget & {
    value: DataView
    startNotifications: () => Promise<unknown>
    writeValueWithResponse: (value: Uint8Array) => Promise<void>
  }
  characteristic.startNotifications = async () => characteristic
  characteristic.writeValueWithResponse = async () => {}
  const device = (ch: unknown) => batteryDevice(ch, batteryNotifications())
  const writes: string[] = []
  const cube = device({
    properties: { write: true, writeWithoutResponse: false },
    writeValueWithResponse: async (v: Uint8Array) => {
      writes.push(new TextDecoder().decode(v))
    },
  })
  const remote = device(characteristic)
  vi.stubGlobal('navigator', {
    bluetooth: {
      requestDevice: vi
        .fn<() => Promise<typeof cube>>()
        .mockResolvedValueOnce(cube)
        .mockResolvedValueOnce(remote),
    },
  })
  const view = mount(HomeView, { attachTo: document.body })
  await connectionButton(view, 'Battery Cube').trigger('click')
  await flushPromises()
  await connectionButton(view, 'Remote').trigger('click')
  await flushPromises()
  const sheet = await openSettings(view)
  expect(sheet.get('button[role="radio"][value="right"]').attributes('aria-checked')).toBe('true')
  expect(sheet.find('fieldset[disabled]').exists()).toBe(false)
  for (const port of [0, 1]) {
    characteristic.value = new DataView(Uint8Array.from([5, 0, 0x45, port, 1]).buffer)
    characteristic.dispatchEvent(new Event('characteristicvaluechanged'))
  }
  await flushPromises()
  expect(writes).toEqual(['b', onlyA('+055a')])
  await vi.advanceTimersByTimeAsync(200)
  expect(writes).toEqual(['b', onlyA('+055a'), onlyA('+065a'), onlyA('+075a')])
  expect(view.get('[data-testid="step"]').text()).toBe('+1')
  expect(sheet.find('fieldset[disabled]').exists()).toBe(true)
  expect(sheet.get('[role="alert"]').text()).toContain('Ferma la Locomotive')
  view.unmount()
})

it('funziona anche quando localStorage non è disponibile', async () => {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {
      throw new Error('denied')
    },
    clear: () => {},
  })
  vi.stubGlobal('navigator', {})
  const view = mount(HomeView, { attachTo: document.body })
  const sheet = await openSettings(view)
  await settingSwitch(sheet, 'Motore B').trigger('click')
  expect(settingSwitch(sheet, 'Motore B').attributes('aria-checked')).toBe('true')
  view.unmount()
})
