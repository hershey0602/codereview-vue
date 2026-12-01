export const IMAGE_OPTIONS = Object.freeze({
  maxFiles: 8,
  maxOriginalBytes: 4 * 1024 * 1024,
  maxWidth: 1400,
  maxSingleHeight: 5000,
  maxMergedHeight: 24000,
  maxStoredChars: Math.floor(3.5 * 1024 * 1024),
})
const fail = (code, message) => ({
  ok: false,
  error: { code, message, retryable: false },
})
function cancelled(signal) {
  if (signal?.aborted)
    throw Object.assign(new Error('图片处理已取消'), {
      code: 'REQUEST_CANCELLED',
    })
}
function invalid(message, code = 'IMAGE_INVALID') {
  throw Object.assign(new Error(message), { code })
}
function decode(url, signal) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const cleanup = () => {
      signal?.removeEventListener('abort', abort)
      image.onload = null
      image.onerror = null
    }
    const abort = () => {
      cleanup()
      image.src = ''
      reject(
        Object.assign(new Error('图片处理已取消'), {
          code: 'REQUEST_CANCELLED',
        }),
      )
    }
    image.onload = () => {
      cleanup()
      resolve(image)
    }
    image.onerror = () => {
      cleanup()
      reject(
        Object.assign(
          new Error('图片无法解码，请选择有效的 PNG、JPEG 或 WebP 图片'),
          { code: 'IMAGE_INVALID' },
        ),
      )
    }
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) {
      abort()
      return
    }
    image.src = url
  })
}
function canvas(width, height) {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  const context = element.getContext('2d')
  if (!context) invalid('浏览器无法处理图片，请重试')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  return { element, context }
}
function jpeg(element) {
  const url = element.toDataURL('image/jpeg', 0.78)
  if (!url.startsWith('data:image/jpeg;base64,'))
    invalid('图片转换失败，请减少图片尺寸')
  return url
}
async function compose(images, signal, options) {
  cancelled(signal)
  if (!images.length) return null
  if (images.length > options.maxFiles)
    invalid('最多添加 8 张截图', 'IMAGE_TOO_LARGE')
  const decoded = []
  for (const item of images) {
    cancelled(signal)
    if (
      !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
        item.dataUrl,
      )
    )
      invalid('截图数据格式无效')
    const image = await decode(item.dataUrl, signal)
    if (
      image.naturalWidth !== item.width ||
      image.naturalHeight !== item.height
    )
      invalid('截图尺寸与原图不一致')
    if (
      item.width < 1 ||
      item.height < 1 ||
      item.width > options.maxWidth ||
      item.height > options.maxSingleHeight
    )
      invalid('单张截图尺寸超限', 'IMAGE_TOO_LARGE')
    decoded.push(image)
  }
  const width = Math.min(
    options.maxWidth,
    Math.max(...images.map((image) => image.width)),
  )
  const heights = images.map((image) =>
    Math.max(1, Math.round((image.height * width) / image.width)),
  )
  const height = heights.reduce((sum, value) => sum + value, 0)
  if (height > options.maxMergedHeight)
    invalid('拼接结果超过 24000 像素，请减少截图', 'IMAGE_TOO_LARGE')
  const { element, context } = canvas(width, height)
  let y = 0
  for (let index = 0; index < decoded.length; index++) {
    cancelled(signal)
    context.drawImage(decoded[index], 0, y, width, heights[index])
    y += heights[index]
  }
  const dataUrl = jpeg(element)
  if (
    images.reduce((sum, image) => sum + image.dataUrl.length, dataUrl.length) >
    options.maxStoredChars
  )
    invalid('图片总量超过 3.5 MiB，请减少截图', 'IMAGE_TOO_LARGE')
  cancelled(signal)
  return { dataUrl, width, height }
}
function imageFailure(error) {
  return fail(
    error.code ?? 'IMAGE_INVALID',
    error.code ? error.message : '图片处理失败，请检查图片并重试',
  )
}
/** @type {import('../domain/ports').ServicesPort['readAndCompose']} */
export async function readAndCompose(files, options = IMAGE_OPTIONS, signal) {
  const limits = Object.fromEntries(
    Object.entries(IMAGE_OPTIONS).map(([key, value]) => [
      key,
      Math.min(
        value,
        Number.isFinite(options[key]) && options[key] > 0
          ? options[key]
          : value,
      ),
    ]),
  )
  const images = []
  try {
    cancelled(signal)
    if (files.length > limits.maxFiles)
      invalid('最多添加 8 张截图', 'IMAGE_TOO_LARGE')
    for (const file of files) {
      cancelled(signal)
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
        invalid('仅支持 PNG、JPEG 和 WebP 图片')
      if (file.size > limits.maxOriginalBytes)
        invalid('每张截图不能超过 4 MB', 'IMAGE_TOO_LARGE')
      const url = URL.createObjectURL(file)
      try {
        const image = await decode(url, signal),
          width = image.naturalWidth,
          height = image.naturalHeight
        if (!width || !height) invalid('图片尺寸无效')
        const scale = Math.min(
          1,
          limits.maxWidth / width,
          limits.maxSingleHeight / height,
        )
        const outputWidth = Math.max(1, Math.round(width * scale)),
          outputHeight = Math.max(1, Math.round(height * scale))
        const { element, context } = canvas(outputWidth, outputHeight)
        context.drawImage(image, 0, 0, outputWidth, outputHeight)
        images.push({
          id: crypto.randomUUID(),
          dataUrl: jpeg(element),
          width: outputWidth,
          height: outputHeight,
          order: images.length,
        })
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    return {
      ok: true,
      value: { images, mergedImage: await compose(images, signal, limits) },
    }
  } catch (error) {
    return imageFailure(error)
  }
}
/** @type {import('../domain/ports').ServicesPort['composeExisting']} */
export async function composeExisting(images, signal) {
  try {
    return {
      ok: true,
      value: await compose(
        [...images].sort((a, b) => a.order - b.order),
        signal,
        IMAGE_OPTIONS,
      ),
    }
  } catch (error) {
    return imageFailure(error)
  }
}
