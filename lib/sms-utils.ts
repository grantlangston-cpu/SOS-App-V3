export function handleText(phoneNumber: string, message?: string) {
  const cleanedNumber = phoneNumber.replace(/\D/g, "")

  const defaultMessage = "Your ShareOfficeSpace booking has been cancelled. Please contact us if you have any questions."
  const encodedMessage = encodeURIComponent(message || defaultMessage)

  const smsUrl = `sms:${cleanedNumber}?body=${encodedMessage}`

  window.location.href = smsUrl
}
