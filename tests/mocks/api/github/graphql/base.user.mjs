//Imports
import picture from "../../../picture.mjs"

/**Mocked data */
export default function({faker, query, login = faker.internet.userName()}) {
  console.debug("metrics/compute/mocks > mocking graphql api result > base/user")
  return ({
    user: {
      databaseId: faker.number.int(10000000),
      name: faker.person.fullName(),
      login,
      createdAt: `${faker.date.past({years: 10})}`,
      avatarUrl: picture,
      websiteUrl: faker.internet.url(),
      twitterUsername: login,
    },
  })
}
