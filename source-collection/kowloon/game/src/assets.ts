declare global {
  interface Window {
    kowloonFiles?: Record<string, string>
  }
}

// Small bursts of 5xx responses can happen when a link is first shared.
// Only retry the failed resource. Embedded data URLs never go on the wire.
export async function loadAsset<T>(path: string, decode: (url: string) => Promise<T>): Promise<T> {
  const embedded = window.kowloonFiles?.[path]
  if (embedded) return decode(embedded)
  const url = import.meta.env.BASE_URL + path
  for (let i = 0; ; i++) {
    try {
      return await decode(i ? url + '?retry=' + i : url)
    } catch (error) {
      if (i >= 2) throw error
      await new Promise(resolve => setTimeout(resolve, 260 * (i + 1) ** 2 + Math.random() * 190))
    }
  }
}

export async function pool<T>(items: Iterable<T>, count: number, load: (resource: T) => Promise<void>) {
  const queue = items[Symbol.iterator]()
  const worker = async () => {
    while (true) {
      const entry = queue.next()
      if (entry.done) return
      await load(entry.value)
    }
  }
  await Promise.all(Array.from({ length: count }, worker))
}
