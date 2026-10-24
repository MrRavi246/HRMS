/**
 * Indian currency number formatting and Words conversion
 */
export function formatIndianNumber(amount) {
    if (amount === null || amount === undefined || isNaN(Number(amount)))
        return '0';
    const num = Math.round(Number(amount));
    const isNegative = num < 0;
    const absStr = Math.abs(num).toString();
    if (absStr.length <= 3) {
        return (isNegative ? '-' : '') + absStr;
    }
    const lastThree = absStr.substring(absStr.length - 3);
    const otherNumbers = absStr.substring(0, absStr.length - 3);
    const formattedOther = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return (isNegative ? '-' : '') + formattedOther + ',' + lastThree;
}
export function numberToIndianWords(amount) {
    if (amount === null || amount === undefined || isNaN(Number(amount)) || Number(amount) === 0) {
        return 'Zero Rupees Only';
    }
    const num = Math.round(Math.abs(Number(amount)));
    const ones = [
        '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
        'Seventeen', 'Eighteen', 'Nineteen'
    ];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    function convertLessThanOneThousand(n) {
        let str = '';
        if (n >= 100) {
            str += ones[Math.floor(n / 100)] + ' Hundred ';
            n %= 100;
        }
        if (n >= 20) {
            str += tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '') + ' ';
        }
        else if (n > 0) {
            str += ones[n] + ' ';
        }
        return str.trim();
    }
    let result = '';
    const crore = Math.floor(num / 10000000);
    let rem = num % 10000000;
    const lakh = Math.floor(rem / 100000);
    rem %= 100000;
    const thousand = Math.floor(rem / 1000);
    rem %= 1000;
    const hundredAndBelow = rem;
    if (crore > 0) {
        result += convertLessThanOneThousand(crore) + ' Crore ';
    }
    if (lakh > 0) {
        result += convertLessThanOneThousand(lakh) + ' Lakh ';
    }
    if (thousand > 0) {
        result += convertLessThanOneThousand(thousand) + ' Thousand ';
    }
    if (hundredAndBelow > 0) {
        result += convertLessThanOneThousand(hundredAndBelow) + ' ';
    }
    const trimmed = result.trim();
    return trimmed ? `${trimmed} Rupees Only` : 'Zero Rupees Only';
}
