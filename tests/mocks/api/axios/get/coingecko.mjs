/**Mocked data */
export default function({faker, url, options}) {
  //Coingecko api
  if (/^https:[/][/]api[.]coingecko[.]com[/]api[/]v3[/]coins[/][^/?#]+[/]market_chart$/.test(url)) {
    //Get market chart (only answered when the query has every parameter the plugin sends)
    if (["vs_currency", "days", "precision"].every(param => options?.params?.[param] !== undefined)) {
      console.debug(`metrics/compute/mocks > mocking coingecko api result > ${url}`)
      return ({
        status: 200,
        data: {
          prices: new Array(100).fill(null).map((_, i) => [Date.now() - (100 - i) * 15 * 60 * 1000, faker.number.int({min: 2000000, max: 3000000}) / 100]),
        },
      })
    }
  }
  if ((/^https:[/][/]api[.]coingecko[.]com[/]api[/]v3[/]coins[/][^/?#]+$/.test(url)) && (options?.params?.market_data !== undefined)) {
    //Get coin (the market data parameter tells it apart from other addresses of the same shape, such as /coins/markets)
    console.debug(`metrics/compute/mocks > mocking coingecko api result > ${url}`)
    return ({
      status: 200,
      data: {
        symbol: "btc",
        name: "Bitcoin",
        image: {
          small: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        },
        market_data: {
          current_price: {
            usd: faker.number.int({min: 2000000, max: 3000000}) / 100,
          },
          price_change_percentage_24h: faker.number.int({min: -1000, max: 1000}) / 100,
        },
      },
    })
  }
}
