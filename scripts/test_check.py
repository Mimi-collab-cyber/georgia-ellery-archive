import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from check import load, validate, probe


class Integrity(unittest.TestCase):
    def setUp(self):
        self.data = load()

    def test_current(self):
        self.assertTrue(validate(self.data))

    def test_clashing_id(self):
        self.data['notes'][0]['id'] = self.data['entities'][0]['id']
        self.assertRaisesRegex(ValueError, 'Duplicate', validate, self.data)

    def test_missing_translation(self):
        self.data['notes'][0]['locator']['zh'] = ' '
        self.assertRaisesRegex(ValueError, 'locator.zh', validate, self.data)

    def test_broken_reference(self):
        self.data['notes'][0]['entity_ids'].append('missing')
        self.assertRaisesRegex(ValueError, 'reference', validate, self.data)

    def test_unsafe_url(self):
        self.data['interviews'][0]['url'] = 'javascript:void(0)'
        self.assertRaisesRegex(ValueError, 'Bad link', validate, self.data)

    def test_http_classification(self):
        url = 'https://example.org/'
        for code, result in [(404, 'missing'), (410, 'missing'), (403, 'review'), (429, 'review')]:
            with patch('check.urlopen', side_effect=HTTPError(url, code, '', None, None)):
                self.assertEqual(probe(url)[0], result)


if __name__ == '__main__':
    unittest.main()
